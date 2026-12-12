import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync, type KeyObject, sign } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { keycloakAccessTokens } from '../src/shared/keycloak-access-token.ts';

const realm = generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 });

const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');

function tokenOf(claims: object, { key = realm.privateKey, kid = 'k1' }: { key?: KeyObject; kid?: string } = {}): string {
    const unsigned = `${encode({ alg: 'RS256', typ: 'JWT', kid })}.${encode(claims)}`;
    return `${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), key).toString('base64url')}`;
}

describe("a person's Keycloak token on the factory API", () => {
    let keycloak: Server;
    let issuer: string;
    let certsCalls = 0;

    before(async () => {
        keycloak = createServer((request, response) => {
            if (request.url !== '/realms/agents/protocol/openid-connect/certs') return void response.writeHead(404).end();
            certsCalls++;
            const jwk = realm.publicKey.export({ format: 'jwk' });
            response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ keys: [{ ...jwk, kid: 'k1', use: 'sig', alg: 'RS256' }] }));
        });
        await new Promise<void>(resolve => keycloak.listen(0, '127.0.0.1', resolve));
        issuer = `http://127.0.0.1:${(keycloak.address() as AddressInfo).port}/realms/agents`;
    });
    after(() => keycloak.close());

    const check = () => keycloakAccessTokens({ issuer, audience: 'factory-api' });
    const inAnHour = () => Math.floor(Date.now() / 1000) + 3600;
    const valid = () => ({ iss: issuer, aud: ['factory-api', 'account'], exp: inAnHour(), sub: 'paul', sid: 'session-1' });

    it('accepts a token the realm signed for the factory, not expired', async () => {
        assert.equal(await check()(`Bearer ${tokenOf(valid())}`), 'valid');
    });

    it('refuses a request without a token', async () => {
        assert.equal(await check()(undefined), 'invalid');
        assert.equal(await check()('Bearer '), 'invalid');
        assert.equal(await check()('Basic cGF1bDpwYXVs'), 'invalid');
    });

    it('refuses a token signed with another key', async () => {
        assert.equal(await check()(`Bearer ${tokenOf(valid(), { key: stranger.privateKey })}`), 'invalid');
    });

    it('refuses a token whose claims were changed after signing', async () => {
        const [header, , signature] = tokenOf(valid()).split('.');
        assert.equal(await check()(`Bearer ${header}.${encode({ ...valid(), sub: 'admin' })}.${signature}`), 'invalid');
    });

    it('refuses an unsigned token and one signed with HMAC', async () => {
        const claims = encode(valid());
        assert.equal(await check()(`Bearer ${encode({ alg: 'none', kid: 'k1' })}.${claims}.`), 'invalid');
        const hmacHeader = encode({ alg: 'HS256', kid: 'k1' });
        const hmac = createHmac('sha256', realm.publicKey.export({ format: 'pem', type: 'spki' }))
            .update(`${hmacHeader}.${claims}`)
            .digest('base64url');
        assert.equal(await check()(`Bearer ${hmacHeader}.${claims}.${hmac}`), 'invalid');
    });

    it('refuses an expired token, one from another issuer and one for another audience', async () => {
        assert.equal(await check()(`Bearer ${tokenOf({ ...valid(), exp: Math.floor(Date.now() / 1000) - 1 })}`), 'invalid');
        assert.equal(await check()(`Bearer ${tokenOf({ ...valid(), iss: 'http://elsewhere/realms/agents' })}`), 'invalid');
        assert.equal(await check()(`Bearer ${tokenOf({ ...valid(), aud: 'agent-registry' })}`), 'invalid');
    });

    it("refuses a client's own token, which has the audience but nobody behind it", async () => {
        const { sid: _, ...ofAClient } = valid();
        assert.equal(await check()(`Bearer ${tokenOf({ ...ofAClient, client_id: 'chat-api' })}`), 'invalid');
        assert.equal(await check()(`Bearer ${tokenOf(ofAClient)}`), 'invalid');
        assert.equal(await check()(`Bearer ${tokenOf({ ...valid(), client_id: 'chat-api' })}`), 'invalid');
    });

    it('reads the realm keys once, even for tokens naming unknown keys', async () => {
        certsCalls = 0;
        const checkToken = check();
        await checkToken(`Bearer ${tokenOf(valid())}`);
        await checkToken(`Bearer ${tokenOf(valid(), { kid: 'forged-1' })}`);
        await checkToken(`Bearer ${tokenOf(valid(), { kid: 'forged-2' })}`);
        assert.equal(certsCalls, 1);
    });

    it('fails rather than letting a token through when Keycloak does not answer', async () => {
        const unreachable = keycloakAccessTokens({ issuer: 'http://127.0.0.1:1/realms/agents', audience: 'factory-api' });
        await assert.rejects(unreachable(`Bearer ${tokenOf(valid())}`));
    });
});
