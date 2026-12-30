// The company's git host, simulated: it holds Paul's repository and those of the backups.
const gitHostUrl = process.env.GIT_HOST_URL ?? 'http://localhost:8090';

/** Its default branch, and the text or the bytes of the files of each branch, by path. */
export type Repository = { defaultBranch: string; branches: Record<string, Record<string, string | Buffer>> };

export const REPOSITORY_ADDRESS = 'https://git.dev.internal/paul/agents.git';

export async function keepRepository({ defaultBranch, branches }: Repository): Promise<void> {
    const inBase64 = (files: Record<string, string | Buffer>) =>
        Object.fromEntries(Object.entries(files).map(([path, content]) => [path, Buffer.from(content as string).toString('base64')]));
    await call('PUT', '/repository', {
        defaultBranch,
        branches: Object.fromEntries(Object.entries(branches).map(([branch, files]) => [branch, inBase64(files)]))
    });
}

export async function makeRepositoryUnreadable(state: 'private' | 'silent'): Promise<void> {
    await call('PUT', '/repository', { state });
}

/** No repository any more, and no request received. */
export async function emptyGitHost(): Promise<void> {
    await call('DELETE', '/repository');
    await call('DELETE', '/backup-repositories');
}

export async function countGitRequests(): Promise<number> {
    return ((await call('GET', '/requests')) as { count: number }).count;
}

/** A repository of the backups: the files of each branch, as text, and its pull requests. */
export type BackupRepository = {
    defaultBranch: string;
    branches: Record<string, Record<string, string>>;
    pullRequests: { state: 'open' | 'closed'; head: { ref: string }; html_url: string }[];
};

export const backupRepositoryAddress = (name: string): string => `https://git.dev.internal/company/${name}`;

/** An empty repository, which the token opens. */
export async function createBackupRepository(name: string, token: string): Promise<void> {
    await call('PUT', `/backup-repositories/${name}`, { token });
}

export async function readBackupRepository(name: string): Promise<BackupRepository> {
    const { branches, ...repository } = (await call('GET', `/backup-repositories/${name}`)) as BackupRepository;
    const asText = (files: Record<string, string>) =>
        Object.fromEntries(Object.entries(files).map(([path, content]) => [path, Buffer.from(content, 'base64').toString('utf8')]));
    return { ...repository, branches: Object.fromEntries(Object.entries(branches).map(([branch, files]) => [branch, asText(files)])) };
}

/** Adds files to the default branch, as a person of the company would. */
export async function addToBackupRepository(name: string, files: Record<string, string | Buffer>): Promise<void> {
    const inBase64 = Object.fromEntries(Object.entries(files).map(([path, content]) => [path, Buffer.from(content).toString('base64')]));
    await call('PATCH', `/backup-repositories/${name}`, { files: inBase64 });
}

export async function silenceBackupRepository(name: string): Promise<void> {
    await call('PATCH', `/backup-repositories/${name}`, { silent: true });
}

/** The access entered until now no longer opens the repository. */
export async function changeBackupRepositoryToken(name: string): Promise<void> {
    await call('PATCH', `/backup-repositories/${name}`, { token: 'another-token' });
}

/** deletesBranch: the repository deletes the branch of a merged pull request, as GitHub does when asked to. */
export async function mergePullRequest(name: string, branch: string, deletesBranch = false): Promise<void> {
    await call('POST', `/backup-repositories/${name}/merge`, { head: branch, deletesBranch });
}

async function call(method: string, path: string, body?: unknown): Promise<unknown> {
    const response = await fetch(`${gitHostUrl}${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (response.status !== 200) throw new Error(`git host: HTTP ${response.status} ${await response.text()}`);
    return response.json();
}
