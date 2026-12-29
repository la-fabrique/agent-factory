// Copy of the factory-api contract: a package does not import another package.
import { readJson, send } from './http.ts';

/** A repository of the company agents are backed up to; its access stays in the vault. */
export type BackupRepository = { name: string; address: string };

/** isFolderFixed: the repository already holds the agent, whose backup goes to the same folder. */
export type BackupDestination = { repository: string; folder: string; isFolderFixed: boolean; branch: string };

/** pullRequest: absent when the default branch already holds the agent as it is. */
export type BackupDone = { status: 'backed-up' | 'up-to-date'; pullRequest?: string };

const repositoryPath = (name: string): string => `/api/backup-repositories/${encodeURIComponent(name)}`;
const backupPath = (agent: string): string => `/api/agents/${encodeURIComponent(agent)}/backup`;

const sending = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
});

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
