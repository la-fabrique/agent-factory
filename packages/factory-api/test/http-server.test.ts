import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createHttpServer, sendJson } from '../src/api/http/index.ts';

describe('the factory API behind sign-in', () => {
    let server: Server;
    let base: string;
    let keycloakAnswers = true;

    before(async () => {
        server = createHttpServer([async (_, response) => (sendJson(response, 200, { reached: true }), true)], {
            checkAccessToken: async authorization => {
                if (!keycloakAnswers) throw new Error('Keycloak injoignable');
                return authorization === 'Bearer good' ? 'valid' : 'invalid';
            }
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    after(() => server.close());

    it('refuses an /api route without a valid token, before any handler runs', async () => {
        for (const headers of [{}, { authorization: 'Bearer forged' }]) {
            const response = await fetch(`${base}/api/agents/support-rh`, { method: 'DELETE', headers });
            assert.equal(response.status, 401);
            assert.equal(response.headers.get('www-authenticate'), 'Bearer');
        }
    });

    it('serves an /api route to a signed-in person', async () => {
        const response = await fetch(`${base}/api/agents`, { headers: { authorization: 'Bearer good' } });
        assert.equal(response.status, 200);
    });

    it('leaves the health check outside sign-in', async () => {
        assert.equal((await fetch(`${base}/health`)).status, 200);
    });

    it('refuses the assistant tools without the token of the creator it acts for', async () => {
        assert.equal((await fetch(`${base}/mcp`, { method: 'POST' })).status, 401);
        assert.equal((await fetch(`${base}/mcp`, { method: 'POST', headers: { authorization: 'Bearer good' } })).status, 200);
    });

    it('answers 503 when Keycloak cannot check the token', async () => {
        keycloakAnswers = false;
        const response = await fetch(`${base}/api/agents`, { headers: { authorization: 'Bearer good' } });
        keycloakAnswers = true;
        assert.equal(response.status, 503);
    });
});
