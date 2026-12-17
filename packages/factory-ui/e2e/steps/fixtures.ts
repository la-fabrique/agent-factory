import { createHash, randomBytes } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { type APIRequestContext, expect, type Page } from '@playwright/test';
import { test as base, createBdd } from 'playwright-bdd';

const factoryApiUrl = process.env.FACTORY_API_URL ?? 'http://localhost:8080';
/** The same factory, started without an evaluator attached. */
export const factoryApiWithoutEvaluatorUrl = process.env.FACTORY_API_WITHOUT_EVALUATOR_URL ?? 'http://localhost:8086';
const evaluatorApiUrl = process.env.EVALUATOR_API_URL ?? 'http://localhost:8090';
const agentRegistryUrl = process.env.AGENT_REGISTRY_URL ?? 'http://localhost:12122';
const agentDeployerUrl = process.env.AGENT_DEPLOYER_URL ?? 'http://localhost:12123';
const devLlmProxyUrl = process.env.DEV_LLM_PROXY_URL ?? 'http://localhost:8082';

const TOOL_STATE = 'la-fabrique.github.io/tool-state';
const BY_SCENARIO = 'la-fabrique.github.io/applied-by-scenario';

const oidcIssuer = process.env.OIDC_ISSUER ?? 'http://keycloak.chat.local:8180/realms/agents';

// The scenarios clean the registry and the deployer up as the company's pipelines would: with the agent-publisher
// service account, the only role that changes them, and that sees all of the registry.
async function publisherToken(scope: 'agent-registry' | 'agent-deployer'): Promise<string> {
    const response = await fetch(`${oidcIssuer}/protocol/openid-connect/token`, {
        method: 'POST',
        body: new URLSearchParams({
            grant_type: 'client_credentials',
            client_id: 'agent-publisher',
            client_secret: process.env.AGENT_PUBLISHER_SECRET ?? 'agent-publisher-dev-secret',
            scope
        })
    });
    const { access_token } = (await response.json()) as { access_token?: string };
    if (access_token === undefined) throw new Error(`Keycloak: no agent-publisher token (status ${response.status})`);
    return access_token;
}

const asPublisher = async (scope: 'agent-registry' | 'agent-deployer' = 'agent-registry') => ({
    headers: { authorization: `Bearer ${await publisherToken(scope)}` }
});

// Paul's token as the factory's web app gets it (authorization code with PKCE), for the calls a scenario makes to
// the factory API outside the page: the API refuses any call without one.
const paulFactoryToken = (): Promise<string> => paulTokenFrom('factory-ui', 'http://factory-ui:8080/');

// Paul's token as the chat sends it to the assistant: exchanged for the audiences of the factory and of the evaluator,
// which the assistant relays to both.
async function paulAssistantToken(): Promise<string> {
    const response = await fetch(`${oidcIssuer}/protocol/openid-connect/token`, {
        method: 'POST',
        body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
            client_id: 'chat-api',
            client_secret: process.env.CHAT_API_CLIENT_SECRET ?? 'chat-api-dev-secret',
            subject_token: await paulTokenFrom('chat-ui', 'http://localhost:5175/'),
            subject_token_type: 'urn:ietf:params:oauth:token-type:access_token',
            scope: 'factory-api'
        })
    });
    const { access_token } = (await response.json()) as { access_token?: string };
    if (access_token === undefined) throw new Error(`Keycloak: no assistant token for paul (status ${response.status})`);
    return access_token;
}

async function paulTokenFrom(clientId: string, redirect: string): Promise<string> {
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
// The volume factory-api keeps the drafts and the ready marks in, mounted in the test container.
const definitionsDir = process.env.DEFINITIONS_DIR;
/** The company's chat the factory leads to; the test container cannot reach it, only see the browser leave for it. */
export const chatUrl = process.env.CHAT_URL ?? 'http://localhost:5175';

export class Paul {
    readonly page: Page;
    /** The tab the chat shows in: the factory's own, unless the factory opened the chat in a new one. */
    chatTab: Page;
    private signedIn = false;

    constructor(page: Page) {
        this.page = page;
        this.chatTab = page;
    }

    // Each scenario has its own browser context, hence its own Keycloak session: Paul signs in every time.
    async signsIn(path: string): Promise<void> {
        this.signedIn = true;
        await this.page.goto(path);
        await this.page.waitForURL(/\/realms\/agents\/protocol\/openid-connect\/auth/);
        await this.page.locator('#username').fill('paul');
        await this.page.locator('#password').fill('paul');
        await this.page.locator('#kc-login').click();
        await expect(this.page.getByTestId('current-user')).toContainText('Paul');
    }

    get isSignedIn(): boolean {
        return this.signedIn;
    }

    /** The page, signing in first only when the scenario has not yet. */
    async opens(path: string): Promise<void> {
        if (this.signedIn) await this.page.goto(path);
        else await this.signsIn(path);
    }

    agent(name: string) {
        return this.page.locator(`[data-agent="${name}"]`);
    }

    agentState(name: string) {
        return this.agent(name).locator('[data-role="agent-state"]');
    }

    workspaceFile(path: string) {
        return this.page.locator(`[data-file="${path}"]`);
    }

    example(question: string) {
        return this.page.locator(`[data-example="${question}"]`);
    }

    toolRequest(name: string) {
        return this.page.locator(`[data-tool-request="${name}"]`);
    }

    toDo(agent: string) {
        return this.page.locator(`[data-to-do="${agent}"]`);
    }

    toolCount(kind: 'validated' | 'requested') {
        return this.page.locator(`[data-tool-count="${kind}"] [data-slot="stat-tile-value"]`);
    }

    mcpServerNames() {
        return this.page.locator('[data-mcp-server]');
    }

    /** The chat cannot be reached from here: the browser is shown an empty page at its address instead. */
    async cannotReachTheChat(): Promise<void> {
        await this.page.context().route(`${new URL(chatUrl).origin}/**`, route => route.fulfill({ contentType: 'text/html', body: '<title>Chat</title>' }));
    }
}

export class Stack {
    private readonly request: APIRequestContext;
    /** The address the factory gave for the last file written, the one the assistant hands Paul in the chat. */
    lastFileLink: string | undefined;

    constructor(request: APIRequestContext) {
        this.request = request;
    }

    async validatedMcpServerNames(): Promise<string[]> {
        const content = (await this.callAssistantTool('list_validated_mcp_servers', {})) as { servers?: { name: string }[] };
        return (content.servers ?? []).map(server => server.name);
    }

    // The tool the assistant calls, called directly: the definition is accepted without an LLM turn.
    async submitAgentDefinition(name: string, yaml: string): Promise<void> {
        const content = (await this.callAssistantTool('submit_agent_definition', { name, yaml })) as { status?: string };
        expect(content.status, JSON.stringify(content)).toBe('accepted');
    }

    async startAgent(name: string): Promise<void> {
        const content = (await this.callAssistantTool('start_agent', { name })) as { status?: string };
        expect(content.status, JSON.stringify(content)).toBe('started');
    }

    async writeWorkspaceFile(agent: string, path: string, content: string): Promise<void> {
        const result = (await this.callAssistantTool('write_workspace_file', { agent, path, content })) as { status?: string; link?: string };
        expect(result.status, JSON.stringify(result)).toBe('written');
        this.lastFileLink = result.link;
    }

    async declareAgentReady(name: string): Promise<void> {
        const content = (await this.callAssistantTool('declare_agent_ready', { name })) as { status?: string };
        expect(content.status, JSON.stringify(content)).toBe('ready');
    }

    // The tool the assistant calls once Paul agrees to ask for a missing tool, called directly.
    async requestTool(name: string, agent: string): Promise<void> {
        const content = (await this.callAssistantTool('request_tool', { name, agent, description: `Ce dont l'agent ${agent} a besoin` })) as {
            status?: string;
        };
        expect(content.status, JSON.stringify(content)).toBe('requested');
    }

    async changeToolRequestState(name: string, state: string): Promise<void> {
        const response = await this.request.patch(`${factoryApiUrl}/api/tool-requests/${name}`, {
            data: { state },
            headers: { authorization: `Bearer ${await paulFactoryToken()}` }
        });
        expect(response.status(), await response.text()).toBe(200);
    }

    async addExample(agent: string, question: string, expected: string): Promise<void> {
        const content = (await this.callAssistantTool('add_example', { agent, question, expected }, evaluatorApiUrl)) as { status?: string };
        expect(content.status, JSON.stringify(content)).toBe('recorded');
    }

    async evaluateAgent(agent: string): Promise<void> {
        const content = (await this.callAssistantTool('evaluate_agent', { agent }, evaluatorApiUrl)) as { status?: string };
        expect(content.status, JSON.stringify(content)).toBe('evaluated');
    }

    /** As an evaluator gives the factory its result for the agent's current definition, with Paul's token. */
    async giveEvaluationResult(agent: string, examples: { question: string; expected: string; passed: boolean; reason?: string }[]): Promise<void> {
        const authorization = `Bearer ${await paulFactoryToken()}`;
        const agentUrl = `${factoryApiUrl}/api/agents/${encodeURIComponent(agent)}`;
        const listed = await this.request.get(`${factoryApiUrl}/api/agents`, { headers: { authorization } });
        const { agents = [] } = (await listed.json()) as { agents?: { name: string; uid?: string }[] };
        const definition = await this.request.get(`${agentUrl}/files/${encodeURIComponent(`${agent}.yaml`)}`, { headers: { authorization } });
        expect(definition.status(), await definition.text()).toBe(200);
        const response = await this.request.put(`${agentUrl}/evaluation`, {
            headers: { authorization },
            data: {
                uid: agents.find(listed => listed.name === agent)?.uid,
                definitionDigest: createHash('sha256')
                    .update(((await definition.json()) as { content: string }).content)
                    .digest('hex'),
                examples,
                outOfDate: false
            }
        });
        expect(response.status(), await response.text()).toBe(204);
    }

    /** The replies the LLM mock gives, the evaluated agent's answer among them. */
    async selectLlmScenario(name: string): Promise<void> {
        const response = await this.request.put(`${devLlmProxyUrl}/scenario`, { data: { name } });
        expect(response.status(), await response.text()).toBe(200);
    }

    async publishAgent(name: string): Promise<void> {
        const content = (await this.callAssistantTool('publish_agent', { name })) as { status?: string };
        expect(content.status, JSON.stringify(content)).toBe('published');
    }

    /** No draft nor ready agent, no requested tool, and the registry's own agents only, whatever the previous scenario left. */
    async reset(): Promise<void> {
        if (definitionsDir === undefined) throw new Error('DEFINITIONS_DIR missing: the definitions volume must be mounted to reset the factory');
        const entries = await readdir(definitionsDir);
        await Promise.all(entries.map(entry => rm(join(definitionsDir, entry), { recursive: true, force: true })));
        await this.withdrawPublishedAgents();
        await this.removeToolRequests();
    }

    // The tools requested by the factory or prepared by a scenario, and only those: the company's own tools stay.
    private async removeToolRequests(): Promise<void> {
        const response = await this.request.get(`${agentRegistryUrl}/v0/companytools?latestOnly=true`, await asPublisher());
        expect(response.status(), await response.text()).toBe(200);
        type Metadata = { name?: string; labels?: Record<string, string>; annotations?: Record<string, string> };
        const { items = [] } = (await response.json()) as { items?: { metadata?: Metadata }[] };
        for (const { metadata } of items) {
            const byScenario = metadata?.labels?.[TOOL_STATE] !== undefined || metadata?.annotations?.[BY_SCENARIO] !== undefined;
            if (byScenario && metadata?.name !== undefined)
                await this.request.delete(`${agentRegistryUrl}/v0/companytools/${metadata.name}/latest`, await asPublisher());
        }
    }

    /** As the IT prepares a company tool, outside the factory, for some teams. */
    async prepareCompanyTool(tool: { name: string; title: string; description: string; toolset: unknown }, teams: string[]): Promise<void> {
        const { name, ...spec } = tool;
        const annotations = { 'la-fabrique.github.io/groups': teams.join(','), [BY_SCENARIO]: 'true' };
        const response = await this.request.post(`${agentRegistryUrl}/v0/apply`, {
            ...(await asPublisher()),
            data: { apiVersion: 'ar.dev/v1alpha1', kind: 'CompanyTool', metadata: { name, annotations }, spec }
        });
        expect(await response.text()).not.toContain('"status":"failed"');
    }

    // The agents the factory published, and only those: the registry's own agents stay.
    private async withdrawPublishedAgents(): Promise<void> {
        const response = await this.request.get(`${agentRegistryUrl}/v0/agents`, await asPublisher());
        expect(response.status(), await response.text()).toBe(200);
        const { items = [] } = (await response.json()) as { items?: { metadata?: { name?: string; annotations?: Record<string, string> } }[] };
        for (const { metadata } of items) {
            if (metadata?.annotations?.['la-fabrique.github.io/published-by'] !== 'factory' || metadata.name === undefined) continue;
            // The deployer that runs the agent stops it, revokes its secrets and withdraws it from the registry.
            const removal = await this.request.delete(`${agentDeployerUrl}/agents/${metadata.name}`, await asPublisher('agent-deployer'));
            expect(removal.status(), await removal.text()).toBe(204);
        }
    }

    /** The agents the chat offers: those the registry runs, ready. */
    async offeredAgents(): Promise<string[]> {
        const response = await this.request.get(`${agentRegistryUrl}/v0/deployments`, await asPublisher());
        expect(response.status(), await response.text()).toBe(200);
        const { items = [] } = (await response.json()) as {
            items?: { spec?: { targetRef?: { kind?: string; name?: string } }; status?: { conditions?: { type?: string; status?: string }[] } }[];
        };
        return items.flatMap(({ spec, status }) =>
            spec?.targetRef?.kind === 'Agent' && spec.targetRef.name !== undefined && status?.conditions?.some(c => c.type === 'Ready' && c.status === 'True')
                ? [spec.targetRef.name]
                : []
        );
    }

    /** Whether the registry still has a deployment of the agent, one it is removing included. */
    async isDeployed(name: string): Promise<boolean> {
        const response = await this.request.get(`${agentRegistryUrl}/v0/deployments?includeTerminating=true`, await asPublisher());
        const { items = [] } = (await response.json()) as { items?: { metadata?: { name?: string } }[] };
        return items.some(({ metadata }) => metadata?.name === name);
    }

    // As the assistant does for Paul: it relays his token to the factory or the evaluator, which read his teams from it.
    private async callAssistantTool(name: string, args: Record<string, string>, baseUrl = factoryApiUrl): Promise<unknown> {
        const token = baseUrl === evaluatorApiUrl ? await paulAssistantToken() : await paulFactoryToken();
        const response = await this.request.post(`${baseUrl}/mcp`, {
            headers: { accept: 'application/json, text/event-stream', authorization: `Bearer ${token}` },
            data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }
        });
        const body = (await response.json()) as { result?: { structuredContent?: unknown } };
        return body.result?.structuredContent;
    }
}

export const test = base.extend<{ paul: Paul; stack: Stack }>({
    paul: async ({ page }, use) => use(new Paul(page)),
    stack: async ({ request }, use) => use(new Stack(request))
});

export const { Given, When, Then, Before } = createBdd(test);
