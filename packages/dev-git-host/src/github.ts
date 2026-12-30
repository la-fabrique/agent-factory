import type { IncomingMessage, ServerResponse } from 'node:http';
import { BackupRepository, DEFAULT_BRANCH, type Pull, type TreeEntry } from './backup-repository.ts';
import { HOST } from './certificate.ts';
import { readJson, send } from './json.ts';

export const OWNER = 'company';
const REPOSITORY = new RegExp(`^/api/v3/repos/${OWNER}/([^/]+)(/.*)?$`);
const CONTROL = /^\/backup-repositories\/([^/]+)(\/merge)?$/;

const repositories = new Map<string, BackupRepository>();

type Answer = { status: number; body: unknown };
const ok = (body: unknown): Answer => ({ status: 200, body });
const created = (body: unknown): Answer => ({ status: 201, body });
const refused = (message: string): Answer => ({ status: 422, body: { message } });
const NOT_FOUND: Answer = { status: 404, body: { message: 'Not Found' } };

/** The part of GitHub's REST API the factory uses (https://docs.github.com/en/rest/git). */
export async function serveGitHub(request: IncomingMessage, url: URL, response: ServerResponse): Promise<void> {
    const [, name = '', path = ''] = REPOSITORY.exec(url.pathname) ?? [];
    const repository = repositories.get(name);
    // Silent: the connection stays open, without an answer.
    if (repository?.isSilent) return;
    const { status, body } = await answerOf(request, url, repository, path);
    send(response, status, body);
}

async function answerOf(request: IncomingMessage, url: URL, repository: BackupRepository | undefined, path: string): Promise<Answer> {
    if (repository === undefined) return NOT_FOUND;
    if (request.headers.authorization !== `Bearer ${repository.token}`) return { status: 401, body: { message: 'Bad credentials' } };
    if (request.method === 'GET') return read(repository, path, url.searchParams);
    return write(repository, `${request.method} ${path}`, (await readJson(request)) as Record<string, unknown>);
}

async function read(repository: BackupRepository, path: string, query: URLSearchParams): Promise<Answer> {
    if (path === '') return ok({ name: repository.name, default_branch: DEFAULT_BRANCH });
    if (path === '/pulls') {
        const isAsked = ({ state }: Pull) => query.get('state') === 'all' || state === (query.get('state') ?? 'open');
        const wanted = (pull: Pull) => isAsked(pull) && `${OWNER}:${pull.head}` === query.get('head') && pull.base === query.get('base');
        // The latest first, as GitHub lists them unless asked otherwise.
        const listed = repository.pulls.filter(wanted).reverse();
        return ok(listed.slice(0, Number(query.get('per_page') ?? 30)).map(pull => shown(repository, pull)));
    }
    const branch = /^\/git\/ref\/heads\/(.+)$/.exec(path)?.[1];
    if (branch !== undefined) {
        const sha = await repository.headOf(decodeURIComponent(branch));
        return sha === undefined ? NOT_FOUND : ok({ ref: `refs/heads/${branch}`, object: { type: 'commit', sha } });
    }
    const [, kind, sha = ''] = /^\/git\/(commits|trees|blobs)\/([0-9a-f]{40})$/.exec(path) ?? [];
    if (kind === 'blobs') return ok({ sha, encoding: 'base64', content: await repository.blob(sha) });
    if (kind === 'commits') return ok(await repository.commit(sha));
    if (kind === 'trees') return ok({ sha, tree: await repository.tree(sha), truncated: false });
    return NOT_FOUND;
}

async function write(repository: BackupRepository, route: string, body: Record<string, unknown>): Promise<Answer> {
    if (route === 'POST /git/trees') {
        const sha = await repository.createTree(body.base_tree as string, body.tree as TreeEntry[]);
        return sha === undefined ? refused('GitRPC::BadObjectState') : created({ sha });
    }
    if (route === 'POST /git/commits') {
        return created({ sha: await repository.createCommit(String(body.message), String(body.tree), body.parents as string[]) });
    }
    if (route === 'POST /git/refs') {
        const branch = String(body.ref).replace('refs/heads/', '');
        if ((await repository.headOf(branch)) !== undefined) return refused('Reference already exists');
        await repository.setHead(branch, String(body.sha));
        return created({ ref: body.ref });
    }
    if (route === 'POST /pulls') return openPull(repository, body as Pick<Pull, 'head' | 'base' | 'title' | 'body'>);
    const branch = /^PATCH \/git\/refs\/heads\/(.+)$/.exec(route)?.[1];
    if (branch === undefined) return NOT_FOUND;
    const head = await repository.headOf(decodeURIComponent(branch));
    if (head === undefined) return refused('Reference does not exist');
    if (body.force !== true && !(await repository.isAncestor(head, String(body.sha)))) return refused('Update is not a fast forward');
    await repository.setHead(decodeURIComponent(branch), String(body.sha));
    return ok({ ref: `refs/heads/${branch}` });
}

async function openPull(repository: BackupRepository, asked: Pick<Pull, 'head' | 'base' | 'title' | 'body'>): Promise<Answer> {
    const { head, base, title, body } = asked;
    const [from, into] = [await repository.headOf(head), await repository.headOf(base)];
    if (from === undefined || into === undefined) return refused('Validation Failed');
    if (await repository.isAncestor(from, into)) return refused(`No commits between ${base} and ${head}`);
    if (repository.pulls.some(pull => pull.state === 'open' && pull.head === head)) return refused(`A pull request already exists for ${OWNER}:${head}.`);
    const pull: Pull = { number: repository.pulls.length + 1, state: 'open', merged_at: null, head, base, title, body };
    repository.pulls.push(pull);
    return created(shown(repository, pull));
}

const shown = ({ name }: BackupRepository, pull: Pull) => ({
    ...pull,
    head: { ref: pull.head },
    base: { ref: pull.base },
    html_url: `https://${HOST}/${OWNER}/${name}/pull/${pull.number}`
});

/** What the scenarios set up and read; false when the route is not one of these. */
export async function controlBackupRepositories(request: IncomingMessage, response: ServerResponse): Promise<boolean> {
    if (`${request.method} ${request.url}` === 'DELETE /backup-repositories') {
        repositories.clear();
        await BackupRepository.removeAll();
        send(response, 200, {});
        return true;
    }
    const [, name = '', merge] = CONTROL.exec(request.url ?? '') ?? [];
    const route = `${request.method}${merge ?? ''}`;
    if (name === '') return false;
    if (route === 'PUT') {
        const { token } = (await readJson(request)) as { token: string };
        repositories.set(name, await BackupRepository.create(name, token));
        send(response, 200, {});
        return true;
    }
    const repository = repositories.get(name);
    if (repository === undefined) send(response, 404, { error: `no repository ${name}` });
    else if (route === 'GET') send(response, 200, await contentOf(repository));
    else if (route === 'PATCH') {
        await change(repository, (await readJson(request)) as Change);
        send(response, 200, {});
    } else if (route === 'POST/merge') {
        const { head, deletesBranch = false } = (await readJson(request)) as { head: string; deletesBranch?: boolean };
        const pull = repository.pulls.find(({ state, head: branch }) => state === 'open' && branch === head);
        if (pull === undefined) throw new Error(`no open pull request from ${head}`);
        await repository.merge(pull, deletesBranch);
        send(response, 200, {});
    } else return false;
    return true;
}

type Change = { files?: Record<string, string>; branch?: string; token?: string; silent?: boolean };

async function change(repository: BackupRepository, { files, branch, token, silent }: Change): Promise<void> {
    if (files !== undefined) await repository.addFiles(files, branch);
    repository.token = token ?? repository.token;
    repository.isSilent = silent ?? repository.isSilent;
}

async function contentOf(repository: BackupRepository): Promise<object> {
    const branches = await Promise.all((await repository.branches()).map(async branch => [branch, await repository.files(branch)] as const));
    return { defaultBranch: DEFAULT_BRANCH, branches: Object.fromEntries(branches), pullRequests: repository.pulls.map(pull => shown(repository, pull)) };
}
