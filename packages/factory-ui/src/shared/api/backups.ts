// Copy of the factory-api contract: a package does not import another package.
import { readJson, send, sending } from './http.ts';

/** A repository of the company agents are backed up to; its access stays in the vault. */
export type BackupRepository = { name: string; address: string };

/** isFolderFixed: the repository already holds the agent, whose backup goes to the same folder. */
export type BackupDestination = { repository: string; folder: string; isFolderFixed: boolean; branch: string };

/** pullRequest: absent when the default branch already holds the agent as it is. */
export type BackupDone = { status: 'backed-up' | 'up-to-date'; pullRequest?: string };

/** leftOut: the files of the folder the factory did not copy, because they are not text. */
export type LoadedAgent = { name: string; leftOut: string[] };

const repositoryPath = (name: string): string => `/api/backup-repositories/${encodeURIComponent(name)}`;
const backupPath = (agent: string): string => `/api/agents/${encodeURIComponent(agent)}/backup`;

export async function listBackupRepositories(): Promise<BackupRepository[]> {
    return (await readJson<{ repositories: BackupRepository[] }>('/api/backup-repositories')).repositories;
}

export async function configureBackupRepository({ name, address }: BackupRepository): Promise<void> {
    await send(repositoryPath(name), sending('PUT', { host: 'github', address }));
}

export async function withdrawBackupRepository(name: string): Promise<void> {
    await send(repositoryPath(name), { method: 'DELETE' });
}

/** Where the backup would go: nothing is copied. */
export async function readBackupDestination(agent: string, repository: string): Promise<BackupDestination> {
    return readJson<BackupDestination>(`${backupPath(agent)}?repository=${encodeURIComponent(repository)}`);
}

export async function backUpAgent(agent: string, to: { repository: string; folder: string }): Promise<BackupDone> {
    return readJson<BackupDone>(backupPath(agent), sending('POST', to));
}

/** branch: empty for the default one of the repository. */
export async function loadAgent(from: { repository: string; folder: string; branch: string }): Promise<LoadedAgent> {
    return readJson<LoadedAgent>('/api/agent-loadings', sending('POST', from));
}
