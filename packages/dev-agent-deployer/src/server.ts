// The agent deployer's contract, served without running any agent.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { AgentRegistry } from './agent-registry.ts';
import { Agents, type Deployment } from './agents.ts';
import { Contract } from './contract.ts';
import { DEFAULT_SCENARIO, SCENARIOS } from './scenarios.ts';

const AUDIENCE = 'agent-deployer';

function required(name: string): string {
    const value = process.env[name];
    if (value === undefined || value === '') throw new Error(`${name} is missing`);
    return value;
}

const contract = new Contract(required('CONTRACT_FILE'));
const registry = new AgentRegistry({
    url: required('AGENT_REGISTRY_URL'),
    runtime: required('AGENT_REGISTRY_RUNTIME'),
    issuer: required('KEYCLOAK_ISSUER'),
    clientId: required('DEPLOYER_CLIENT_ID'),
    clientSecret: required('DEPLOYER_CLIENT_SECRET')
});
const agents = new Agents(registry);

createServer((request, response) => {
    void serve(request, response).catch(error => problem(response, 500, String(error)));
}).listen(Number(process.env.PORT ?? 8080));

async function serve(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = new URL(request.url ?? '/', 'http://mock').pathname;
    const route = `${request.method} ${path}`;
    if (route === 'GET /health') return send(response, 200, { status: 'ok' });
    if (route === 'PUT /scenario') return selectScenario(await readJson(request), response);
    if (route === 'GET /requests') return send(response, 200, { requests: agents.requests() });
    const name = /^\/agents\/([^/]+)$/.exec(path)?.[1];
    if (name === undefined) return problem(response, 404, `${route} not simulated`);
    if (!isForDeployer(request.headers.authorization)) return problem(response, 401, `a token for the audience ${AUDIENCE} is required`);
    return serveAgent(request, decodeURIComponent(name), response);
}

async function serveAgent(request: IncomingMessage, name: string, response: ServerResponse): Promise<void> {
    const breach = contract.breachOf('Name', name);
    if (breach !== undefined) return problem(response, 422, breach);
    if (request.method === 'PUT') return deploy(name, await readJson(request), response);
    if (request.method === 'DELETE') {
        await agents.remove(name);
        return send(response, 204);
    }
    if (request.method !== 'GET') return problem(response, 405, `${request.method} not simulated`);
    const status = agents.statusOf(name);
    return status === undefined ? send(response, 404) : sendStatus(response, 200, status);
}

async function deploy(name: string, body: unknown, response: ServerResponse): Promise<void> {
    const breach = contract.breachOf('AgentDeployment', body);
    if (breach !== undefined) return problem(response, 422, `the request breaks the contract: ${breach}`);
    if (await registry.isTakenByAnother(name)) return problem(response, 409, `the factory did not publish ${name}`);
    return sendStatus(response, 202, agents.deploy(name, body as Deployment));
}

// The signature is not checked: this only catches a factory that sends the token of another service.
function isForDeployer(authorization = ''): boolean {
    const payload = /^Bearer [^.]+\.([^.]+)\./.exec(authorization)?.[1];
    if (payload === undefined) return false;
    const { aud } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { aud?: string | string[] };
    return [aud].flat().includes(AUDIENCE);
}

function selectScenario(body: unknown, response: ServerResponse): void {
    const name = typeof body === 'object' && body !== null && 'name' in body ? String(body.name) : DEFAULT_SCENARIO;
    if (!(name in SCENARIOS)) {
        send(response, 400, { error: `unknown scenario: "${name}"`, scenarios: Object.keys(SCENARIOS) });
        return;
    }
    agents.selectScenario(name);
    send(response, 200, { scenario: name });
}

// Checked as sent: JSON leaves out the fields without a value.
function sendStatus(response: ServerResponse, code: number, status: object): void {
    const breach = contract.breachOf('AgentStatus', JSON.parse(JSON.stringify(status)));
    if (breach !== undefined) throw new Error(`this mock breaks the contract: ${breach}`);
    send(response, code, status);
}

const problem = (response: ServerResponse, code: number, title: string): void => send(response, code, { title });

function send(response: ServerResponse, code: number, body?: unknown): void {
    response.writeHead(code, { 'content-type': 'application/json' });
    response.end(body === undefined ? undefined : JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    for await (const chunk of request as AsyncIterable<Buffer>) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString('utf8');
    return text === '' ? {} : JSON.parse(text);
}
