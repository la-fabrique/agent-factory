// Tokens of the development realm. A person signs in as in the chat's web app (authorization code with PKCE, public
// client): the realm grants no password shortcut, so the runner fills in Keycloak's login form like a browser would.
// The chat then exchanges that token for one the agent registry accepts; a publisher uses its service account. Paul
// signs in to the factory through its own web app's client, whose token the factory API requires.
import { createHash, randomBytes } from 'node:crypto';

const issuer = process.env.OIDC_ISSUER ?? 'http://keycloak.chat.local:8180/realms/agents';
type WebApp = { id: string; redirect: string };
const CHAT_UI: WebApp = { id: 'chat-ui', redirect: 'http://localhost:5175/' };
const FACTORY_UI: WebApp = { id: 'factory-ui', redirect: 'http://factory-ui:8080/' };
const CHAT_API = { id: 'chat-api', secret: process.env.CHAT_API_CLIENT_SECRET ?? 'chat-api-dev-secret' };
const PUBLISHER = { id: 'agent-publisher', secret: process.env.AGENT_PUBLISHER_SECRET ?? 'agent-publisher-dev-secret' };
const REGISTRY_SCOPE = 'agent-registry';
const DEPLOYER_SCOPE = 'agent-deployer';
// Tokens of the development realm live five minutes: one is reused well within that.
const REUSE_MS = 60_000;

type Grant = { access_token?: string };

async function token(form: Record<string, string>, who: string): Promise<string> {
    const response = await fetch(`${issuer}/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams(form) });
    const body = (await response.json()) as Grant;
    if (!body.access_token) throw new Error(`Keycloak: no token for ${who} (status ${response.status}): ${JSON.stringify(body)}`);
    return body.access_token;
}

function cachedBy<K>(fetchToken: (key: K) => Promise<string>): (key: K) => Promise<string> {
    const cache = new Map<K, { token: string; until: number }>();
    return async key => {
        const hit = cache.get(key);
        if (hit !== undefined && Date.now() < hit.until) return hit.token;
        const fresh = await fetchToken(key);
        cache.set(key, { token: fresh, until: Date.now() + REUSE_MS });
        return fresh;
    };
}

/** The person's token, as a web app gets it; the password of each development person is their username. */
async function signIn(username: string, app: WebApp): Promise<string> {
    const verifier = randomBytes(32).toString('base64url');
    const authorize = new URL(`${issuer}/protocol/openid-connect/auth`);
    authorize.search = new URLSearchParams({
        client_id: app.id,
        redirect_uri: app.redirect,
        response_type: 'code',
        scope: 'openid',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256'
    }).toString();
    const loginPage = await fetch(authorize, { redirect: 'manual' });
    const cookies = loginPage.headers
        .getSetCookie()
        .map(cookie => cookie.split(';')[0])
        .join('; ');
    const action = /<form[^>]*action="([^"]+)"/.exec(await loginPage.text())?.[1];
    if (!action) throw new Error(`Keycloak: no login form for ${username} (status ${loginPage.status})`);
    const login = await fetch(action.replaceAll('&amp;', '&'), {
        method: 'POST',
        redirect: 'manual',
        headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookies },
        body: new URLSearchParams({ username, password: username, credentialId: '' })
    });
    const code = new URL(login.headers.get('location') ?? '', app.redirect).searchParams.get('code');
    if (!code) throw new Error(`Keycloak: sign-in refused for ${username} (status ${login.status})`);
    return token({ grant_type: 'authorization_code', client_id: app.id, redirect_uri: app.redirect, code, code_verifier: verifier }, username);
}

/** What the chat reads the agent registry with on the person's behalf: their token, exchanged for the registry. */
export const registryTokenOf = cachedBy(async (username: string) =>
    token(
        {
            grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
            client_id: CHAT_API.id,
            client_secret: CHAT_API.secret,
            subject_token: await signIn(username, CHAT_UI),
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            scope: REGISTRY_SCOPE
        },
        `${username} at the agent registry`
    )
);

/** What the chat sends an agent that declares the audience of the person's token it wants: their token, exchanged. */
const exchangedForAgent = cachedBy(async (who: `${string} ${string}`) => {
    const [username = '', audience = ''] = who.split(' ');
    return token(
        {
            grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
            client_id: CHAT_API.id,
            client_secret: CHAT_API.secret,
            subject_token: await signIn(username, CHAT_UI),
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            scope: audience
        },
        `${username} for ${audience}`
    );
});
export const personTokenFor = (username: string, audience: string): Promise<string> => exchangedForAgent(`${username} ${audience}`);

/** What the company's pipelines declare with: the only role that changes the registry, and sees all of it. */
export const publisherToken = cachedBy(async (_: 'publisher') =>
    token({ grant_type: 'client_credentials', client_id: PUBLISHER.id, client_secret: PUBLISHER.secret, scope: REGISTRY_SCOPE }, PUBLISHER.id)
);

/** What a company pipeline calls the agent deployer with, as the factory does: the same publisher role. */
export const deployerPublisherToken = cachedBy(async (_: 'publisher') =>
    token(
        { grant_type: 'client_credentials', client_id: PUBLISHER.id, client_secret: PUBLISHER.secret, scope: DEPLOYER_SCOPE },
        `${PUBLISHER.id} at the agent deployer`
    )
);

/** What the factory's web app calls the factory API with once the person has signed in. */
export const factoryTokenOf = cachedBy((username: string) => signIn(username, FACTORY_UI));
