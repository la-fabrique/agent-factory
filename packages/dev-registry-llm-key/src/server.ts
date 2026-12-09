// Management API of the LLM key registry, served on its admin address: it lists, declares and revokes the keys
// the LLM accepts.
import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { type ConfigResource, DEFAULT_SCENARIO, keyFromValue, type LlmKey, SCENARIOS } from './scenarios.ts';

const KEYS_PATH = '/api/config/resources/llm.apiKey';

// A single scenario is active at a time (PUT /scenario): test scenarios must run one after another.
let current = DEFAULT_SCENARIO;
// Declared keys, as the registry keeps them in its database; cleared by every scenario change so that a test never
// sees a key another test declared.
const keys = new Map<string, LlmKey>();

const resource = (id: string, value: LlmKey): ConfigResource => ({ kind: 'llm.apiKey', id, value, source: 'database' });

createServer((request, response) => {
    void manage(request, response).catch(error => send(response, 500, { error: String(error) }));
}).listen(Number(process.env.ADMIN_PORT ?? 15000));

async function manage(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = new URL(request.url ?? '/', 'http://mock').pathname;
    if (request.method === 'GET' && path === '/health') {
        send(response, 200, { status: 'ok' });
        return;
    }
    if (request.method === 'PUT' && path === '/scenario') {
        selectScenario(await readJson(request), response);
        return;
    }
    const scenario = SCENARIOS[current];
    const isKeys = path === KEYS_PATH;
    const keyId = path.startsWith(`${KEYS_PATH}/`) ? decodeURIComponent(path.slice(KEYS_PATH.length + 1)) : undefined;
    if (!isKeys && keyId === undefined) {
        send(response, 404, { error: `${request.method} ${path} not simulated` });
        return;
    }
    if (scenario === undefined || scenario === 'unreachable') {
        send(response, 503, { error: 'LLM key registry unreachable (test scenario)' });
        return;
    }
    if (request.method === 'GET' && isKeys) {
        send(response, 200, { resources: [...keys].map(([id, value]) => resource(id, value)) });
        return;
    }
    if (request.method !== 'PUT' && request.method !== 'DELETE') {
        send(response, 404, { error: `${request.method} ${path} not simulated` });
        return;
    }
    if (scenario.readOnly) {
        text(response, 403, 'UI is configured as read-only');
        return;
    }
    if (request.method === 'PUT' && isKeys) {
        declareKeys(await readJson(request), response);
        return;
    }
    if (request.method === 'DELETE' && keyId !== undefined) {
        revokeKey(keyId, response);
        return;
    }
    send(response, 404, { error: `${request.method} ${path} not simulated` });
}

function declareKeys(body: unknown, response: ServerResponse): void {
    const values = typeof body === 'object' && body !== null && 'resources' in body && Array.isArray(body.resources) ? body.resources : [];
    const parsed = values.map(item => (typeof item === 'object' && item !== null && 'value' in item ? keyFromValue(item.value) : 'missing value'));
    const error = values.length === 0 ? 'resources must not be empty' : parsed.find(item => typeof item === 'string');
    if (error !== undefined) {
        text(response, 400, error);
        return;
    }
    const declared = (parsed as LlmKey[]).map(value => {
        const id = randomUUID();
        keys.set(id, value);
        return resource(id, value);
    });
    send(response, 200, { resources: declared });
}

function revokeKey(id: string, response: ServerResponse): void {
    if (!keys.delete(id)) {
        text(response, 404, `config resource not found: llm.apiKey/${id}`);
        return;
    }
    send(response, 200, { status: 'success', message: 'Configuration resource deleted successfully' });
}

function selectScenario(body: unknown, response: ServerResponse): void {
    const name = typeof body === 'object' && body !== null && 'name' in body ? String(body.name) : '';
    if (!(name in SCENARIOS)) {
        send(response, 400, { error: `unknown scenario: "${name}"`, scenarios: Object.keys(SCENARIOS) });
        return;
    }
    current = name;
    keys.clear();
    send(response, 200, { scenario: current });
}

function send(response: ServerResponse, status: number, body: unknown): void {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
}

function text(response: ServerResponse, status: number, body: string): void {
    response.writeHead(status, { 'content-type': 'text/plain' });
    response.end(body);
}

async function readJson(request: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    for await (const chunk of request as AsyncIterable<Buffer>) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');
    return body === '' ? {} : JSON.parse(body);
}
