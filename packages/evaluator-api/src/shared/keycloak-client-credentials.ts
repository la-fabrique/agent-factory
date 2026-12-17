export type ClientCredentialsConfig = { issuer: string; clientId: string; clientSecret: string; scope: string };

// Renewed this long before it expires, so that a call never leaves with a token that dies on the way.
const MARGIN_MS = 30_000;

/** The evaluator API's own Keycloak token (client credentials grant), kept until shortly before it expires. */
export function clientCredentialsToken(config: ClientCredentialsConfig): () => Promise<string> {
    let cached: { token: string; expiresAt: number } | undefined;
    return async () => {
        if (cached !== undefined && Date.now() < cached.expiresAt) return cached.token;
        const response = await fetch(`${config.issuer.replace(/\/$/, '')}/protocol/openid-connect/token`, {
            method: 'POST',
            body: new URLSearchParams({ grant_type: 'client_credentials', client_id: config.clientId, client_secret: config.clientSecret, scope: config.scope })
        }).catch(() => undefined);
        if (response === undefined) throw new Error('Keycloak injoignable');
        const body = (await response.json().catch(() => ({}))) as { access_token?: unknown; expires_in?: unknown };
        if (!response.ok || typeof body.access_token !== 'string')
            throw new Error(`Keycloak : jeton de l'exécuteur d'évaluations refusé (HTTP ${response.status})`);
        const lifetimeMs = typeof body.expires_in === 'number' ? body.expires_in * 1000 : 0;
        cached = { token: body.access_token, expiresAt: Date.now() + lifetimeMs - MARGIN_MS };
        return cached.token;
    };
}
