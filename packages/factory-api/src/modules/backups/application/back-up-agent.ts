import { definitionPath } from '../../workspaces/index.ts';
import { type ExaminedFiles, type FileNature, folderOf } from '../domain/backup-folder.ts';
import {
    backupBranchOf,
    definitionsToExamine,
    type ExaminedRepository,
    filesToExamine,
    heldFolderOf,
    openPullRequestOf,
    planBackup,
    recordingFolder
} from '../domain/backup-plan.ts';
import type { BackupRepository, GitHostKind } from '../domain/backup-repository.ts';
import type { AgentDefinitions, BackupRepositoryStorage, GitHost, OpenedRepository, RepositoryAccess, WorkspaceFiles } from './ports.ts';
import { unconfiguredReason } from './unconfigured-repository.ts';

type BackupDependencies = {
    repositories: BackupRepositoryStorage;
    access: RepositoryAccess;
    hosts: Record<GitHostKind, GitHost>;
    workspaces: WorkspaceFiles;
    definitions: AgentDefinitions;
};

// The git host limits how many calls it takes at once.
const FILES_READ_AT_ONCE = 8;

type NotDone = { status: 'unknown-agent' } | { status: 'refused'; reason: string };

/** Where a backup would go; the folder is fixed when the repository already holds the agent. */
export type BackupDestination = { repository: string; folder: string; isFolderFixed: boolean; branch: string };
type DestinationOutcome = { status: 'found'; destination: BackupDestination } | NotDone;

type BackupRequest = { agent: string; repository: string; folder?: string; person: string };
/** pullRequest: undefined when the default branch already holds the agent as it is. */
export type BackupOutcome = { status: 'backed-up'; pullRequest: string } | { status: 'up-to-date'; pullRequest?: string } | NotDone;

type Found = {
    status: 'found';
    host: GitHost;
    opened: OpenedRepository;
    state: ExaminedRepository;
    held?: string;
    files: ReadonlyMap<string, string>;
};

/** Copies the workspace of an agent, as it is, to a configured repository, and changes nothing in the factory. */
export class BackUpAgent {
    private readonly on: BackupDependencies;

    constructor(dependencies: BackupDependencies) {
        this.on = dependencies;
    }

    /** What Paul confirms before a backup: nothing is written. */
    async destinationOf(agent: string, repository: string): Promise<DestinationOutcome> {
        const found = await this.find(agent, repository);
        if (found.status !== 'found') return found;
        const { held } = found;
        return { status: 'found', destination: { repository, folder: held ?? agent, isFolderFixed: held !== undefined, branch: backupBranchOf(agent) } };
    }

    async execute({ agent, repository, folder: requested, person }: BackupRequest): Promise<BackupOutcome> {
        const found = await this.find(agent, repository);
        if (found.status !== 'found') return found;
        const { host, opened, state, held, files } = found;
        const chosen = folderOf(requested ?? held ?? agent);
        if (!chosen.ok) return { status: 'refused', reason: chosen.reason };
        if (held !== undefined && chosen.folder !== held) {
            return {
                status: 'refused',
                reason: `le dépôt « ${repository} » contient déjà l'agent dans le dossier « ${held} » : sa sauvegarde va dans ce dossier`
            };
        }
        const toBackUp = { definition: definitionPath(agent), files };
        const examined = await this.examine(host, opened, filesToExamine(state, chosen.folder, toBackUp));
        const plan = planBackup(state, chosen.folder, toBackUp, examined);
        if (plan.status === 'refused') return plan;
        if (plan.status === 'up-to-date') return { status: 'up-to-date', pullRequest: openPullRequestOf(state) };

        const branch = backupBranchOf(agent);
        const title = `Back up the agent ${agent}`;
        const body = recordingFolder(`Backed up from the factory by ${person}`, chosen.folder);
        await host.write(opened, { branch, isNew: state.backupBranch === undefined, commit: plan.commit, message: `${title}\n\n${body}` });
        const pullRequest = openPullRequestOf(state) ?? (await host.openPullRequest(opened, { branch, into: state.defaultBranch.name, title, body }));
        return { status: 'backed-up', pullRequest };
    }

    private async examine(host: GitHost, opened: OpenedRepository, files: { path: string; id: string }[]): Promise<ExaminedFiles> {
        const natures = await this.naturesOf(
            host,
            opened,
            files.map(({ id }) => id)
        );
        return new Map(files.map(({ path, id }) => [path, natures.get(id) ?? 'other']));
    }

    /** What each file is, by the id git gives it. */
    private async naturesOf(host: GitHost, opened: OpenedRepository, ids: string[]): Promise<Map<string, FileNature>> {
        const natures = new Map<string, FileNature>();
        for (let start = 0; start < ids.length; start += FILES_READ_AT_ONCE) {
            const read = ids.slice(start, start + FILES_READ_AT_ONCE).map(async id => {
                const text = await host.textOf(opened, id);
                natures.set(id, text === undefined ? 'other' : this.on.definitions.declaresAgents(text) ? 'agent' : 'text');
            });
            await Promise.all(read);
        }
        return natures;
    }

    private async find(agent: string, name: string): Promise<Found | NotDone> {
        const files = await this.on.workspaces.filesOf(agent);
        if (files === undefined) return { status: 'unknown-agent' };
        const repository = await this.on.repositories.find(name);
        if (repository === undefined) return { status: 'refused', reason: await unconfiguredReason(this.on.repositories, name) };
        if (files.size === 0) return { status: 'refused', reason: `l'agent « ${agent} » n'a encore aucun fichier à sauvegarder` };
        const host = this.on.hosts[repository.host];
        const opened = await this.open(repository);
        const read = await host.read(opened, backupBranchOf(agent));
        const natures = await this.naturesOf(host, opened, definitionsToExamine(read, definitionPath(agent)));
        const state = { ...read, definitions: new Set([...natures].filter(([, nature]) => nature === 'agent').map(([id]) => id)) };
        const held = heldFolderOf(state, definitionPath(agent));
        return held.ok ? { status: 'found', host, opened, state, held: held.folder, files } : { status: 'refused', reason: held.reason };
    }

    private async open(repository: BackupRepository): Promise<OpenedRepository> {
        return { address: repository.address, access: await this.on.access.of(repository) };
    }
}
