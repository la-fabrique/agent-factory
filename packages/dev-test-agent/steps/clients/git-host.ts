// The company's git host, simulated: it holds the repositories a platform administrator configures.
const gitHostUrl = process.env.GIT_HOST_URL ?? 'http://localhost:8090';

/** No repository any more. */
export async function emptyGitHost(): Promise<void> {
    await call('DELETE', '/backup-repositories');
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

/** Adds files to a branch, the default one unless another is named, as a person of the company would. */
export async function addToBackupRepository(name: string, files: Record<string, string | Buffer>, branch?: string): Promise<void> {
    const inBase64 = Object.fromEntries(Object.entries(files).map(([path, content]) => [path, Buffer.from(content).toString('base64')]));
    await call('PATCH', `/backup-repositories/${name}`, { files: inBase64, branch });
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
