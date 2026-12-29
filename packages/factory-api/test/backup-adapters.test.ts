import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';
import { GitHubHost } from '../src/modules/backups/adapters/github-host.ts';
import { OpenBaoRepositoryAccess } from '../src/modules/backups/adapters/openbao-repository-access.ts';
import { BackupFailure } from '../src/modules/backups/index.ts';

type Answer = { status: number; body?: unknown; headers?: Record<string, string> };

describe('what the backups ask other systems', () => {
    let server: Server;
    let url: string;
    let answers: Record<string, Answer | 'silent'> = {};
    let received: { route: string; headers: IncomingMessage['headers']; body: unknown }[] = [];

    before(async () => {
        server = createServer(async (request, response) => {
            const chunks: Buffer[] = [];
            for await (const chunk of request) chunks.push(chunk as Buffer);
            const route = `${request.method} ${decodeURIComponent(request.url ?? '')}`;
            received.push({ route, headers: request.headers, body: chunks.length === 0 ? undefined : JSON.parse(Buffer.concat(chunks).toString()) });
            const answer = answers[route] ?? { status: 404 };
            if (answer !== 'silent') response.writeHead(answer.status, answer.headers).end(JSON.stringify(answer.body ?? {}));
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    after(() => {
        server.closeAllConnections();
        server.close();
    });
    beforeEach(() => {
        received = [];
        answers = {};
    });

    const repository = () => ({ address: `${url}/acme/hr`, access: 's3cret' });
    const REPO = '/api/v3/repos/acme/hr';
    const ok = (body: unknown): Answer => ({ status: 200, body });

    const withDefaultBranch = (truncated = false) => ({
        [`GET ${REPO}`]: ok({ default_branch: 'main' }),
        [`GET ${REPO}/git/ref/heads/main`]: ok({ object: { sha: 'c1' } }),
        [`GET ${REPO}/git/commits/c1`]: ok({ tree: { sha: 't1' } }),
        [`GET ${REPO}/git/trees/t1?recursive=1`]: ok({
            truncated,
            tree: [
                { path: 'hr', type: 'tree', sha: 't2' },
                { path: 'hr/a.md', type: 'blob', sha: 'b1' }
            ]
        }),
        [`GET ${REPO}/pulls?state=open&head=acme:backup/x&base=main`]: ok([])
    });

    it('reads the branches of a repository, the backup branch missing', async () => {
        answers = withDefaultBranch();
        assert.deepEqual(await new GitHubHost(1000).read(repository(), 'backup/x'), {
            defaultBranch: { name: 'main', commit: 'c1', files: new Map([['hr/a.md', 'b1']]) },
            backupBranch: undefined,
            pullRequest: undefined
        });
        assert.ok(received.every(({ headers }) => headers.authorization === 'Bearer s3cret'));
    });

    it('fails rather than plan on a list of files the host cut short', async () => {
        answers = withDefaultBranch(true);
        await assert.rejects(new GitHubHost(1000).read(repository(), 'backup/x'), /trop de fichiers/);
    });

    it('adds a commit to an existing branch without rewriting it', async () => {
        answers = {
            [`GET ${REPO}/git/commits/c1`]: ok({ tree: { sha: 't1' } }),
            [`POST ${REPO}/git/trees`]: { status: 201, body: { sha: 't9' } },
            [`POST ${REPO}/git/commits`]: { status: 201, body: { sha: 'c9' } },
            [`PATCH ${REPO}/git/refs/heads/backup/x`]: ok({})
        };
        const changes = { written: new Map([['x/é.md', 'Congés\r\n']]), removed: ['x/old.md'] };
        await new GitHubHost(1000).write(repository(), {
            branch: 'backup/x',
            isNew: false,
            commit: { base: 'c1', parents: ['c0', 'c1'], changes },
            message: 'm'
        });
        const file = { mode: '100644', type: 'blob' };
        assert.deepEqual(
            received.slice(1).map(({ body }) => body),
            [
                {
                    base_tree: 't1',
                    tree: [
                        { path: 'x/é.md', ...file, content: 'Congés\r\n' },
                        { path: 'x/old.md', ...file, sha: null }
                    ]
                },
                { message: 'm', tree: 't9', parents: ['c0', 'c1'] },
                { sha: 'c9', force: false }
            ]
        );
    });

    it('tells Paul why the host did not do it, never with the access or what the host answered', async () => {
        const body = { message: 'Bad credentials s3cret' };
        for (const [answer, reason] of [
            [{ status: 401, body }, /refuse l'accès/],
            [{ status: 403, body }, /refuse l'accès/],
            [{ status: 403, body, headers: { 'x-ratelimit-remaining': '0' } }, /trop de demandes/],
            [{ status: 404, body }, /introuvable/],
            [{ status: 301, body, headers: { location: `${url}/elsewhere` } }, /changé d'adresse/],
            [{ status: 422, body }, /n'a pas accepté/],
            [{ status: 502, body }, /HTTP 502/],
            ['silent', /ne répond pas/]
        ] as const) {
            answers = { [`GET ${REPO}`]: answer };
            await assert.rejects(new GitHubHost(100).read(repository(), 'backup/x'), (error: Error) => {
                assert.ok(error instanceof BackupFailure);
                assert.match(error.message, reason);
                assert.doesNotMatch(error.message, /s3cret/);
                return true;
            });
        }
        assert.ok(!received.some(({ route }) => route.includes('elsewhere')), 'a redirection was followed');
    });

    it('reads the access of a repository in the vault, and tells when there is none', async () => {
        const access = new OpenBaoRepositoryAccess({ url: new URL(url), token: 'factory-token', mount: 'backup-repositories' });
        await assert.rejects(access.of('hr'), /aucun accès n'est saisi/);
        answers = { 'GET /v1/backup-repositories/data/hr': ok({ data: { data: { token: 's3cret' } } }) };
        assert.equal(await access.of('hr'), 's3cret');
        assert.equal(received.at(-1)?.headers['x-vault-token'], 'factory-token');
        answers = { 'GET /v1/backup-repositories/data/hr': { status: 403 } };
        await assert.rejects(access.of('hr'), /HTTP 403/);
        const down = new OpenBaoRepositoryAccess({ url: new URL('http://127.0.0.1:1'), token: 't', mount: 'm' });
        await assert.rejects(down.of('hr'), /ne répond pas/);
    });
});
