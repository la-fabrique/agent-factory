import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { clientCredentialsToken } from '../src/shared/keycloak-client-credentials.ts';

describe("the factory's Keycloak token for the agent registry", () => {
    let keycloak: Server;
    let issuer: string;
    let grants: URLSearchParams[] = [];
    let answer: { status: number; body: unknown } = { status: 200, body: {} };

    before(async () => {
        keycloak = createServer((request, response) => {
            let body = '';
            request.on('data', chunk => (body += chunk));
            request.on('end', () => {
                if (request.url === '/realms/agents/protocol/openid-connect/token') grants.push(new URLSearchParams(body));
                response
                    .writeHead(answer.status, { 'content-type': 'application/json' })
                    .end(typeof answer.body === 'string' ? answer.body : JSON.stringify(answer.body));
            });
        });
        await new Promise<void>(resolve => keycloak.listen(0, '127.0.0.1', resolve));
        issuer = `http://127.0.0.1:${(keycloak.address() as AddressInfo).port}/realms/agents`;
    });
    after(() => keycloak.close());

    const config = () => ({ issuer, clientId: 'factory-api', clientSecret: 's3cret', scope: 'agent-registry' });

    it('asks for the agent-registry scope with its client credentials, and reuses the token until shortly before it expires', async () => {
        grants = [];
        answer = { status: 200, body: { access_token: 't1', expires_in: 300 } };
        const token = clientCredentialsToken(config());
        assert.equal(await token(), 't1');
        assert.equal(await token(), 't1');
        assert.equal(grants.length, 1);
        assert.deepEqual(Object.fromEntries(grants[0] ?? []), {
            grant_type: 'client_credentials',
            client_id: 'factory-api',
            client_secret: 's3cret',
            scope: 'agent-registry'
        });
    });

    it('asks again for a token about to expire', async () => {
        grants = [];
        answer = { status: 200, body: { access_token: 't2', expires_in: 10 } };
        const token = clientCredentialsToken(config());
        await token();
        await token();
        assert.equal(grants.length, 2);
    });

    it('asks again for a token whose lifetime Keycloak does not give', async () => {
        grants = [];
        answer = { status: 200, body: { access_token: 't3' } };
        const token = clientCredentialsToken({ ...config(), issuer: `${issuer}/` });
        await token();
        await token();
        assert.equal(grants.length, 2);
    });

    it('fails on an answer without a token', async () => {
        for (const refusal of [
            { status: 200, body: {} },
            { status: 502, body: 'Bad Gateway' },
            { status: 401, body: { access_token: 'refused' } }
        ]) {
            answer = refusal;
            await assert.rejects(clientCredentialsToken(config())(), new RegExp(`HTTP ${refusal.status}`));
        }
    });

    it('fails when Keycloak refuses the client', async () => {
        answer = { status: 401, body: { error: 'unauthorized_client' } };
        await assert.rejects(clientCredentialsToken(config())(), /jeton du registre d'agents refusé \(HTTP 401\)/);
    });

    it('fails when Keycloak cannot be reached', async () => {
        await assert.rejects(clientCredentialsToken({ ...config(), issuer: 'http://127.0.0.1:1/realms/agents' })(), /Keycloak injoignable/);
    });
});
