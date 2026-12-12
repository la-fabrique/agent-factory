import { createPublicKey, type KeyObject, verify, type webcrypto } from 'node:crypto';

export type AccessTokenConfig = { issuer: string; audience: string };

/** 'valid' only for a token Keycloak signed for a client of its own, for this issuer and audience, and not expired. */
export type AccessTokenCheck = (authorization: string | undefined) => Promise<'valid' | 'invalid'>;

// Keycloak rotates its keys rarely: an unknown key id reloads them, but not more often than this, so that forged key
// ids cannot make every request call Keycloak.
const RELOAD_INTERVAL_MS = 30_000;

/** Checks a client's Keycloak access token: signature against the realm's keys, issuer, audience and expiry. */
export function keycloakClientTokens(config: AccessTokenConfig): AccessTokenCheck {
    const keys = realmKeys(`${config.issuer.replace(/\/$/, '')}/protocol/openid-connect/certs`);
    return async authorization => {
        const token = /^Bearer (\S+)$/.exec(authorization ?? '')?.[1];
        const parts = token?.split('.');
        if (parts?.length !== 3) return 'invalid';
        const [encodedHeader = '', encodedPayload = '', signature = ''] = parts;
        const header = decoded(encodedHeader);
        const payload = decoded(encodedPayload);
        // RS256 only: accepting the algorithm the token names would let a token signed with "none" or HMAC through.
        if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || payload === undefined) return 'invalid';
        const key = await keys(header.kid);
        if (key === undefined) return 'invalid';
        const signed = verify('RSA-SHA256', Buffer.from(`${encodedHeader}.${encodedPayload}`), key, Buffer.from(signature, 'base64url'));
        return signed && isForUs(payload, config) && isOfAClient(payload) ? 'valid' : 'invalid';
    };
}

function isForUs(payload: Record<string, unknown>, config: AccessTokenConfig): boolean {
    const now = Date.now() / 1000;
    const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    return (
        payload.iss === config.issuer &&
        audiences.includes(config.audience) &&
        typeof payload.exp === 'number' &&
        now < payload.exp &&
        (typeof payload.nbf !== 'number' || payload.nbf <= now)
    );
}

// Only the factory asks for evaluations, with a token of its own client: a person's token exchanged for this audience
// would let anyone signed in run agents with the company tools' access. As the agent deployer does, the token must carry
// the agent-publisher realm role, which no person holds; Keycloak gives a sign-in session (`sid`) to a person's token
// only.
const PUBLISHER_ROLE = 'agent-publisher';

function isOfAClient(payload: Record<string, unknown>): boolean {
    const access = payload.realm_access;
    const roles = typeof access === 'object' && access !== null && 'roles' in access && Array.isArray(access.roles) ? access.roles : [];
    return roles.includes(PUBLISHER_ROLE) && payload.sid === undefined;
}

function decoded(part: string): Record<string, unknown> | undefined {
    try {
        const value: unknown = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
        return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined;
    } catch {
        return undefined;
    }
}

function realmKeys(certsUrl: string): (kid: string) => Promise<KeyObject | undefined> {
    let known = new Map<string, KeyObject>();
    let loadedAt = 0;
    return async kid => {
        if (!known.has(kid) && Date.now() - loadedAt >= RELOAD_INTERVAL_MS) {
            const response = await fetch(certsUrl).catch(() => undefined);
            if (response?.ok !== true) throw new Error('Keycloak is unreachable: the token cannot be checked');
            const { keys = [] } = (await response.json()) as { keys?: (webcrypto.JsonWebKey & { kid?: string; use?: string })[] };
            known = new Map(
                keys
                    .filter(jwk => jwk.kty === 'RSA' && jwk.use !== 'enc' && typeof jwk.kid === 'string')
                    .map(jwk => [jwk.kid as string, createPublicKey({ key: jwk, format: 'jwk' })])
            );
            loadedAt = Date.now();
        }
        return known.get(kid);
    };
}
