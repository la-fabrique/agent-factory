// The company's git host, simulated: it holds the repositories of the backups.
const gitHostUrl = process.env.GIT_HOST_URL ?? 'http://localhost:8090';

/** The paths of the files of each branch, and the pull requests. */
export type HeldRepository = {
    defaultBranch: string;
    branches: Record<string, string[]>;
    pullRequests: { state: 'open' | 'closed'; head: { ref: string }; html_url: string }[];
};

export const repositoryAddress = (name: string): string => `https://git.dev.internal/company/${name}`;

/** An empty repository, which the token opens. */
export async function createRepository(name: string, token: string): Promise<void> {
    await call('PUT', `/backup-repositories/${name}`, { token });
}

export async function readRepository(name: string): Promise<HeldRepository> {
    const { branches, ...repository } = (await call('GET', `/backup-repositories/${name}`)) as Omit<HeldRepository, 'branches'> & {
        branches: Record<string, Record<string, string>>;
    };
    return { ...repository, branches: Object.fromEntries(Object.entries(branches).map(([branch, files]) => [branch, Object.keys(files)])) };
}

/** Adds a file to the default branch, as a person of the company would. */
export async function addFile(name: string, path: string, content: string): Promise<void> {
    await call('PATCH', `/backup-repositories/${name}`, { files: { [path]: Buffer.from(content).toString('base64') } });
}

export async function emptyGitHost(): Promise<void> {
    await call('DELETE', '/backup-repositories');
}

async function call(method: string, path: string, body?: unknown): Promise<unknown> {
    const response = await fetch(`${gitHostUrl}${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (response.status !== 200) throw new Error(`git host: HTTP ${response.status} ${await response.text()}`);
    return response.json();
}
