import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createHttpServer, sendJson } from '../src/api/http/index.ts';

// A token the stubbed check accepts by its signature part, with the realm roles the role check reads.
const tokenWith = (signature: string, roles: string[]): string =>
    `Bearer ${['{}', JSON.stringify({ realm_access: { roles } }), signature].map(part => Buffer.from(part).toString('base64url')).join('.')}`;
const VALID = Buffer.from('good').toString('base64url');
const paul = tokenWith('good', ['agent-editor']);
const marie = tokenWith('good', ['offline_access']);
const jean = tokenWith('good', ['resource-admin']);

describe('the factory API behind sign-in', () => {
    let server: Server;
    let base: string;
    let keycloakAnswers = true;

    before(async () => {
        server = createHttpServer([async (_, response) => (sendJson(response, 200, { reached: true }), true)], {
            checkAccessToken: async authorization => {
                if (!keycloakAnswers) throw new Error('Keycloak injoignable');
                return authorization?.endsWith(`.${VALID}`) ? 'valid' : 'invalid';
            },
            requiredRole: 'agent-editor',
            alsoOpenTo: [
                { role: 'resource-admin', path: '/api/tool-requests' },
                { role: 'resource-admin', path: '/api/settings' }
            ]
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    after(() => server.close());

    it('refuses an /api route without a valid token, before any handler runs', async () => {
        for (const headers of [{}, { authorization: tokenWith('forged', ['agent-editor']) }]) {
            const response = await fetch(`${base}/api/agents/support-rh`, { method: 'DELETE', headers });
            assert.equal(response.status, 401);
            assert.equal(response.headers.get('www-authenticate'), 'Bearer');
            assert.equal(response.headers.get('content-type'), 'application/json');
        }
    });

    it('serves an /api route to a signed-in agent creator', async () => {
        const response = await fetch(`${base}/api/agents`, { headers: { authorization: paul } });
        assert.equal(response.status, 200);
    });

    it('refuses the /api routes and the assistant tools to a signed-in person without the role, before any handler runs', async () => {
        for (const [path, method] of [
            ['/api/agents', 'GET'],
            ['/mcp', 'POST']
        ] as const) {
            const response = await fetch(`${base}${path}`, { method, headers: { authorization: marie } });
            assert.equal(response.status, 403);
            assert.match(((await response.json()) as { error: string }).error, /agent-editor/);
        }
    });

    it('serves the tool requests and the settings, and nothing else, to a signed-in person of the IT', async () => {
        for (const [path, method] of [
            ['/api/tool-requests', 'GET'],
            ['/api/tool-requests/paie', 'PATCH'],
            ['/api/settings', 'GET']
        ] as const) {
            assert.equal((await fetch(`${base}${path}`, { method, headers: { authorization: jean } })).status, 200);
            assert.equal((await fetch(`${base}${path}`, { method, headers: { authorization: paul } })).status, 200);
            const refused = await fetch(`${base}${path}`, { method, headers: { authorization: marie } });
            assert.equal(refused.status, 403);
            assert.match(((await refused.json()) as { error: string }).error, /agent-editor.*resource-admin/);
        }
        for (const [path, method] of [
            ['/api/agents', 'GET'],
            ['/api/tool-requests-archive', 'GET'],
            ['/api/agents/api/tool-requests/paie', 'GET'],
            ['/mcp', 'POST']
        ] as const) {
            assert.equal((await fetch(`${base}${path}`, { method, headers: { authorization: jean } })).status, 403);
        }
    });

    it('answers the health check itself', async () => {
        const response = await fetch(`${base}/health`);
        assert.deepEqual([response.status, await response.text()], [200, 'ok']);
    });

    it('asks for a sign-in on /api and what is under it only', async () => {
        assert.equal((await fetch(`${base}/api`)).status, 401);
        assert.equal((await fetch(`${base}/assets/api/logo`)).status, 200);
    });

    it('refuses the assistant tools without the token of the creator it acts for', async () => {
        assert.equal((await fetch(`${base}/mcp`, { method: 'POST' })).status, 401);
        assert.equal((await fetch(`${base}/mcp`, { method: 'POST', headers: { authorization: paul } })).status, 200);
    });

    it('answers 503 when Keycloak cannot check the token', async () => {
        keycloakAnswers = false;
        const response = await fetch(`${base}/api/agents`, { headers: { authorization: paul } });
        keycloakAnswers = true;
        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), { error: 'Keycloak injoignable' });
    });
});

describe('a factory API whose handler fails', () => {
    it('answers 500 and keeps serving', async () => {
        const server = createHttpServer([() => Promise.reject(new Error('broken'))], { checkAccessToken: async () => 'valid', requiredRole: 'agent-editor' });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        try {
            const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/agents`;
            for (const _ of ['first', 'second']) {
                const response = await fetch(url, { headers: { authorization: paul } });
                assert.deepEqual([response.status, await response.text()], [500, 'Error: broken']);
            }
        } finally {
            server.close();
        }
    });
});
