import { invalidNameReason, isValidAgentName, loadedAgentFilesOf, MAX_LOADED_AGENT_BYTES, oversizedAgentReason } from '../../workspaces/index.ts';
import { folderOf } from '../domain/backup-folder.ts';
import type { GitHostKind } from '../domain/backup-repository.ts';
import { isBranchName } from '../domain/branch-name.ts';
import type { BackupRepositoryStorage, DefinitionCheck, GitHost, NewAgents, RepositoryAccess } from './ports.ts';
import { unconfiguredReason } from './unconfigured-repository.ts';

type LoadingDependencies = {
    repositories: BackupRepositoryStorage;
    access: RepositoryAccess;
    hosts: Record<GitHostKind, GitHost>;
    check: DefinitionCheck;
    agents: NewAgents;
};

/** branch: the default one of the repository when Paul chose none. */
export type AgentToLoad = { repository: string; folder: string; branch?: string; creatorTeams: string[] };

/** leftOut: the files of the folder that are not text, by path from the folder. */
export type LoadingOutcome = { status: 'loaded'; name: string; leftOut: string[] } | { status: 'refused'; reasons: string[] };

/** Copies the folder of an agent, as it is, from a configured repository: the agent is checked like any other, then kept
 * as a draft, or nothing is. Where it comes from is not kept. */
export class LoadAgent {
    private readonly on: LoadingDependencies;

    constructor(dependencies: LoadingDependencies) {
        this.on = dependencies;
    }

    async execute({ repository: asked, folder: requested, branch, creatorTeams }: AgentToLoad): Promise<LoadingOutcome> {
        const chosen = folderOf(requested);
        if (!chosen.ok) return refused(chosen.reason);
        const { folder } = chosen;
        // The name is not made readable, as when an agent is started: the definition's file carries it.
        const name = folder.slice(folder.lastIndexOf('/') + 1);
        if (!isValidAgentName(name)) return refused(invalidNameReason(name));
        if (branch !== undefined && !isBranchName(branch)) return refused(`« ${branch} » n'est pas un nom de branche`);
        const repository = await this.on.repositories.find(asked);
        if (repository === undefined) return refused(await unconfiguredReason(this.on.repositories, asked));

        const opened = { address: repository.address, access: await this.on.access.of(repository) };
        const content = await this.on.hosts[repository.host].readFolder(opened, { folder, branch, maxBytes: MAX_LOADED_AGENT_BYTES });
        if (content.status === 'no-branch') return refused(`le dépôt « ${asked} » n'a pas de branche « ${content.branch} »`);
        if (content.status === 'no-folder') return refused(`le dépôt « ${asked} » n'a pas de dossier « ${folder} » sur la branche « ${content.branch} »`);
        if (content.status === 'too-large') return refused(oversizedAgentReason(name));

        const loaded = loadedAgentFilesOf(
            name,
            [...content.files].map(([path, text]) => ({ path, content: text }))
        );
        if (!loaded.ok) return refused(loaded.reason);
        const reasons = await this.on.check.refusalsOf(loaded.definition, creatorTeams);
        if (reasons.length > 0) return { status: 'refused', reasons };
        // Only the storage tells whether the name is free: another agent may take it during the checks.
        if (await this.on.agents.create(name, loaded.files)) return { status: 'loaded', name, leftOut: content.leftOut };
        return refused(`le nom « ${name} » est déjà pris par un autre agent, qu'un chargement ne remplace jamais`);
    }
}

const refused = (reason: string): LoadingOutcome => ({ status: 'refused', reasons: [reason] });
