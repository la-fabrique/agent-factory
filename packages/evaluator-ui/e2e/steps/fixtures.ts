import { createHash, randomBytes } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { type APIRequestContext, expect, type Page } from '@playwright/test';
import { test as base, createBdd } from 'playwright-bdd';

const factoryApiUrl = process.env.FACTORY_API_URL ?? 'http://localhost:8080';
const evaluatorApiUrl = process.env.EVALUATOR_API_URL ?? 'http://localhost:8090';
const devLlmProxyUrl = process.env.DEV_LLM_PROXY_URL ?? 'http://localhost:8082';
const oidcIssuer = process.env.OIDC_ISSUER ?? 'http://keycloak.chat.local:8180/realms/agents';
// The volume factory-api keeps the drafts in, mounted in the test container.
const definitionsDir = process.env.DEFINITIONS_DIR;

// Paul's token as the chat sends it to the assistant: exchanged for the audiences of the factory and of the evaluator,
// which the assistant relays to both.
async function paulAssistantToken(): Promise<string> {
    const response = await fetch(`${oidcIssuer}/protocol/openid-connect/token`, {
        method: 'POST',
        body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
            client_id: 'chat-api',
            client_secret: process.env.CHAT_API_CLIENT_SECRET ?? 'chat-api-dev-secret',
            subject_token: await paulSignedInTo('chat-ui', 'http://localhost:5175/'),
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            scope: 'factory-api'
        })
    });
    const { access_token } = (await response.json()) as { access_token?: string };
    if (access_token === undefined) throw new Error(`Keycloak: no assistant token for paul (status ${response.status})`);
    return access_token;
}

// Paul signs in to a web app (authorization code with PKCE), outside the browser.
async function paulSignedInTo(clientId: string, redirect: string): Promise<string> {
    const verifier = randomBytes(32).toString('base64url');
    const authorize = new URL(`${oidcIssuer}/protocol/openid-connect/auth`);
    authorize.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirect,
        response_type: 'code',
        scope: 'openid',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
        code_challenge_method: 'S256'
    }).toString();
    const loginPage = await fetch(authorize, { redirect: 'manual' });
    const cookie = loginPage.headers
        .getSetCookie()
        .map(value => value.split(';')[0])
        .join('; ');
    const action = /<form[^>]*action="([^"]+)"/.exec(await loginPage.text())?.[1];
    if (action === undefined) throw new Error(`Keycloak: no login form for paul (status ${loginPage.status})`);
    const login = await fetch(action.replaceAll('&amp;', '&'), {
        method: 'POST',
        redirect: 'manual',
        headers: { 'content-type': 'application/x-www-form-urlencoded', cookie },
        body: new URLSearchParams({ username: 'paul', password: 'paul', credentialId: '' })
    });
    const code = new URL(login.headers.get('location') ?? '', redirect).searchParams.get('code');
    if (code === null) throw new Error(`Keycloak: sign-in refused for paul (status ${login.status})`);
    const response = await fetch(`${oidcIssuer}/protocol/openid-connect/token`, {
        method: 'POST',
        body: new URLSearchParams({ grant_type: 'authorization_code', client_id: clientId, redirect_uri: redirect, code, code_verifier: verifier })
    });
    const { access_token } = (await response.json()) as { access_token?: string };
    if (access_token === undefined) throw new Error(`Keycloak: no ${clientId} token for paul (status ${response.status})`);
    return access_token;
}

export class Paul {
    readonly page: Page;
    private signedIn = false;

    constructor(page: Page) {
        this.page = page;
    }

    // Each scenario has its own browser context, hence its own Keycloak session: Paul signs in every time.
    async opens(path: string): Promise<void> {
        await this.page.goto(path);
        if (this.signedIn) return;
        this.signedIn = true;
        await this.page.waitForURL(/\/realms\/agents\/protocol\/openid-connect\/auth/);
        await this.page.locator('#username').fill('paul');
        await this.page.locator('#password').fill('paul');
        await this.page.locator('#kc-login').click();
        await expect(this.page.getByTestId('current-user')).toContainText('Paul');
    }

    row(attribute: 'example' | 'evaluation', value: string) {
        return this.page.locator(`[data-${attribute}="${value}"]`);
    }
}

// What the assistant does for Paul before he looks, called directly: start the agent, record examples, evaluate.
export class Stack {
    private readonly request: APIRequestContext;

    constructor(request: APIRequestContext) {
        this.request = request;
    }

    async submitAgentDefinition(name: string, yaml: string): Promise<void> {
        const content = await this.callTool(factoryApiUrl, 'submit_agent_definition', { name, yaml });
        expect(content.status, JSON.stringify(content)).toBe('accepted');
    }

    async addExample(agent: string, question: string, expected: string): Promise<void> {
        const content = await this.callTool(evaluatorApiUrl, 'add_example', { agent, question, expected });
        expect(content.status, JSON.stringify(content)).toBe('recorded');
    }

    async evaluateAgent(agent: string): Promise<void> {
        const content = await this.callTool(evaluatorApiUrl, 'evaluate_agent', { agent });
        expect(content.status, JSON.stringify(content)).toBe('evaluated');
    }

    /** The replies the LLM mock gives, the evaluated agent's answer among them. */
    async selectLlmScenario(name: string): Promise<void> {
        const response = await this.request.put(`${devLlmProxyUrl}/scenario`, { data: { name } });
        expect(response.status(), await response.text()).toBe(200);
    }

    /** No agent left by a previous scenario. */
    async reset(): Promise<void> {
        if (definitionsDir === undefined) throw new Error('DEFINITIONS_DIR missing: the definitions volume must be mounted to reset the factory');
        const entries = await readdir(definitionsDir);
        await Promise.all(entries.map(entry => rm(join(definitionsDir, entry), { recursive: true, force: true })));
    }

    // As the assistant does for Paul: it relays his token, which names the factory and the evaluator.
    private async callTool(baseUrl: string, name: string, args: Record<string, string>): Promise<Record<string, unknown>> {
        const response = await this.request.post(`${baseUrl}/mcp`, {
            headers: { accept: 'application/json, text/event-stream', authorization: `Bearer ${await paulAssistantToken()}` },
            data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }
        });
        const body = (await response.json()) as { result?: { structuredContent?: Record<string, unknown> } };
        return body.result?.structuredContent ?? {};
    }
}

export const test = base.extend<{ paul: Paul; stack: Stack }>({
    paul: async ({ page }, use) => use(new Paul(page)),
    stack: async ({ request }, use) => use(new Stack(request))
});

export const { Given, When, Then, Before } = createBdd(test);
