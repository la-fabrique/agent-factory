// The company's git host, simulated: it holds one repository, Paul's.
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
}

export async function countGitRequests(): Promise<number> {
    return ((await call('GET', '/requests')) as { count: number }).count;
}

async function call(method: string, path: string, body?: unknown): Promise<unknown> {
    const response = await fetch(`${gitHostUrl}${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (response.status !== 200) throw new Error(`git host: HTTP ${response.status} ${await response.text()}`);
    return response.json();
}
