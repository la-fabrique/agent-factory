import { asPerson, factoryApiUrl } from './factory.ts';

/** Where the factory would back the agent up, for Paul to confirm. */
export type Destination = { repository: string; folder: string; isFolderFixed: boolean; branch: string };

export type BackupOutcome = { status: 'backed-up' | 'up-to-date'; pullRequest?: string } | { status: 'not-done'; reason: string };

/** leftOut: the files of the folder the factory did not copy, because they are not text. */
export type LoadingOutcome = { status: 'loaded'; name: string; leftOut: string[] } | { status: 'not-loaded'; reason: string };

type Answer = { status: number; text: string };

async function call(path: string, init: RequestInit = {}, person = 'paul'): Promise<Answer> {
    const response = await fetch(`${factoryApiUrl}${path}`, await asPerson(person, init));
    return { status: response.status, text: await response.text() };
}

const sending = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
});

const backupOf = (agent: string): string => `/api/agents/${encodeURIComponent(agent)}/backup`;
const repositoryPath = (name: string): string => `/api/backup-repositories/${encodeURIComponent(name)}`;
const reasonIn = ({ text }: Answer): string => (JSON.parse(text) as { error: string }).error;

function expectStatus(answer: Answer, status: number, what: string): Answer {
    if (answer.status !== status) throw new Error(`${what}: HTTP ${answer.status} ${answer.text}`);
    return answer;
}

/** The reason the factory gives when it refuses the person, undefined once the repository is configured. */
export async function configureBackupRepository(person: string, name: string, address: string): Promise<string | undefined> {
    const answer = await call(repositoryPath(name), sending('PUT', { host: 'github', address }), person);
    if (answer.status === 403) return reasonIn(answer);
    expectStatus(answer, 200, `backup repository ${name}`);
    return undefined;
}

export async function withdrawBackupRepository(person: string, name: string): Promise<void> {
    expectStatus(await call(repositoryPath(name), { method: 'DELETE' }, person), 204, `withdrawal of ${name}`);
}

/** The names of the repositories the factory offers for a backup. */
export async function listBackupRepositories(): Promise<string[]> {
    const { text } = expectStatus(await call('/api/backup-repositories'), 200, 'backup repositories');
    return (JSON.parse(text) as { repositories: { name: string }[] }).repositories.map(({ name }) => name);
}

export async function askDestination(agent: string, repository: string): Promise<Destination> {
    const answer = await call(`${backupOf(agent)}?repository=${encodeURIComponent(repository)}`);
    return JSON.parse(expectStatus(answer, 200, `destination of ${agent}`).text) as Destination;
}

export async function backUpAgent(agent: string, to: { repository: string; folder?: string }): Promise<BackupOutcome> {
    const answer = await call(backupOf(agent), sending('POST', to));
    if (answer.status === 200) return JSON.parse(answer.text) as BackupOutcome;
    if (answer.status === 409 || answer.status === 503) return { status: 'not-done', reason: reasonIn(answer) };
    throw new Error(`backup of ${agent}: HTTP ${answer.status} ${answer.text}`);
}

export async function loadAgentFrom(from: { repository: string; folder: string; branch?: string }): Promise<LoadingOutcome> {
    const answer = await call('/api/agent-loadings', sending('POST', from));
    if (answer.status === 201) return JSON.parse(answer.text) as LoadingOutcome;
    if (answer.status === 409 || answer.status === 503) return { status: 'not-loaded', reason: reasonIn(answer) };
    throw new Error(`loading of ${from.folder}: HTTP ${answer.status} ${answer.text}`);
}

/** Every answer of the factory about the backups of an agent, as the browser receives it. */
export async function readAllShownOfBackups(agent: string, repository: string): Promise<string[]> {
    const answers = [
        await call('/api/backup-repositories'),
        await call(`${backupOf(agent)}?repository=${encodeURIComponent(repository)}`),
        await call(backupOf(agent), sending('POST', { repository })),
        await call('/api/agents'),
        await call(`/api/agents/${encodeURIComponent(agent)}/files`),
        await call('/api/settings')
    ];
    return answers.map(answer => expectStatus(answer, 200, 'what the factory shows').text);
}
