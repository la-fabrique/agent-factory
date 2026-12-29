import { definitionPath } from '../../workspaces/index.ts';
import { folderOf } from '../domain/backup-folder.ts';
import { backupBranchOf, commitMessageOf, heldFolderOf, planBackup, type RepositoryState } from '../domain/backup-plan.ts';
import type { BackupRepository, GitHostKind } from '../domain/backup-repository.ts';
import type { BackupRepositoryStorage, GitHost, OpenedRepository, RepositoryAccess, WorkspaceFiles } from './ports.ts';

export type BackupDependencies = {
    repositories: BackupRepositoryStorage;
    access: RepositoryAccess;
    hosts: Record<GitHostKind, GitHost>;
    workspaces: WorkspaceFiles;
};

type NotDone = { status: 'unknown-agent' } | { status: 'refused'; reason: string };

/** Where a backup would go; the folder is fixed when the repository already holds the agent. */
export type BackupDestination = { repository: string; folder: string; isFolderFixed: boolean; branch: string };
export type DestinationOutcome = { status: 'found'; destination: BackupDestination } | NotDone;

export type BackupRequest = { agent: string; repository: string; folder?: string; person: string };
/** pullRequest: undefined when the default branch already holds the agent as it is. */
export type BackupOutcome = { status: 'backed-up'; pullRequest: string } | { status: 'up-to-date'; pullRequest?: string } | NotDone;

type Found = {
    status: 'found';
    host: GitHost;
    opened: OpenedRepository;
    state: RepositoryState;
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
        const plan = planBackup(state, chosen.folder, { definition: definitionPath(agent), files });
        if (plan.status === 'refused') return plan;
        if (plan.status === 'up-to-date') return { status: 'up-to-date', pullRequest: state.pullRequest };

        const branch = backupBranchOf(agent);
        const title = `Back up the agent ${agent}`;
        const body = `Backed up from the factory by ${person}`;
        const message = commitMessageOf(`${title}\n\n${body}`, chosen.folder);
        await host.write(opened, { branch, isNew: state.backupBranch === undefined, commit: plan.commit, message });
        const pullRequest = state.pullRequest ?? (await host.openPullRequest(opened, { branch, into: state.defaultBranch.name, title, body }));
        return { status: 'backed-up', pullRequest };
    }

    private async find(agent: string, name: string): Promise<Found | NotDone> {
        const files = await this.on.workspaces.filesOf(agent);
        if (files === undefined) return { status: 'unknown-agent' };
        const repository = await this.on.repositories.find(name);
        if (repository === undefined) return { status: 'refused', reason: await this.unconfiguredReason(name) };
        if (files.size === 0) return { status: 'refused', reason: `l'agent « ${agent} » n'a encore aucun fichier à sauvegarder` };
        const host = this.on.hosts[repository.host];
        const opened = await this.open(repository);
        const state = await host.read(opened, backupBranchOf(agent));
        const held = heldFolderOf(state, definitionPath(agent));
        return 'refused' in held ? { status: 'refused', reason: held.refused } : { status: 'found', host, opened, state, held: held.folder, files };
    }

    private async open({ name, address }: BackupRepository): Promise<OpenedRepository> {
        return { address, access: await this.on.access.of(name) };
    }

    private async unconfiguredReason(name: string): Promise<string> {
        const isNoneConfigured = (await this.on.repositories.list()).length === 0;
        return isNoneConfigured
            ? "aucun dépôt de sauvegarde n'est configuré : demandez à un administrateur de la plateforme"
            : `le dépôt « ${name} » n'est pas configuré pour les sauvegardes`;
    }
}
