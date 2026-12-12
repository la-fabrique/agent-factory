import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { checkApiKey } from './api-key.ts';
import { isJudgeRequest, verdictOf } from './judge.ts';
import { hasTools, lastToolResultOf, type MessagesRequest, positionOf } from './messages-request.ts';
import { DEFAULT_SCENARIO, type Reply, SCENARIOS, type StreamedReply, TITLE_REPLY, UNSCRIPTED_REPLY } from './scenarios.ts';
import { streamOf } from './sse.ts';
import { relay, type Upstream } from './upstream.ts';

// A single script is active at a time (PUT /scenario): test scenarios must run one after another.
let current = DEFAULT_SCENARIO;
let requestCount = 0;

// No default for an address or a key: a forgotten variable stops the start instead of accepting every call.
function required(name: string): string {
    const value = process.env[name];
    if (!value) throw new Error(`${name} missing`);
    return value;
}
const llmKeyRegistryUrl = new URL(required('LLM_KEY_REGISTRY_URL'));
const fixedApiKey = required('FIXED_API_KEY');
// The factory's one key for the agents it evaluates and for their judge: every call with it is an evaluation.
const evaluationApiKey = required('EVALUATION_API_KEY');
// Without an upstream, the active scenario answers every accepted call.
const upstream = upstreamOf(process.env.UPSTREAM_URL, process.env.UPSTREAM_API_KEY);

function upstreamOf(url: string | undefined, apiKey: string | undefined): Upstream | undefined {
    if (!url && !apiKey) return undefined;
    if (!url || !apiKey) throw new Error('UPSTREAM_URL and UPSTREAM_API_KEY go together');
    return { url: new URL(url), apiKey };
}

createServer((request, response) => {
    void route(request, response).catch(error => send(response, 500, { error: String(error) }));
}).listen(Number(process.env.PORT ?? 8080));

async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = new URL(request.url ?? '/', 'http://mock').pathname;
    if (request.method === 'GET' && path === '/health') send(response, 200, { status: 'ok' });
    else if (request.method === 'PUT' && path === '/scenario') selectScenario(await readJson(request), response);
    else if (request.method === 'POST' && path === '/v1/messages') await messages(request, response);
    else send(response, 404, { error: `${request.method} ${path} non simulé` });
}

function selectScenario(body: unknown, response: ServerResponse): void {
    const name = typeof body === 'object' && body !== null && 'name' in body ? String(body.name) : '';
    if (!(name in SCENARIOS)) {
        send(response, 400, { error: `scénario inconnu : « ${name} »`, scenarios: Object.keys(SCENARIOS) });
        return;
    }
    current = name;
    send(response, 200, { scenario: current });
}

async function messages(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const raw = await readText(request);
    const body = (raw === '' ? {} : JSON.parse(raw)) as MessagesRequest;
    const key = request.headers['x-api-key'];
    const verdict = await checkApiKey(typeof key === 'string' ? key : undefined, body.model, llmKeyRegistryUrl, [fixedApiKey, evaluationApiKey]);
    // Same status and error body as the Anthropic API, so that the agent reports the refusal as it would in production.
    if (verdict === 'unknown-key') sendError(response, 401, 'authentication_error', 'invalid x-api-key');
    else if (verdict === 'model-not-allowed') sendError(response, 403, 'permission_error', `model ${String(body.model)} not allowed for this key`);
    else if (upstream !== undefined) await relay(request, raw, upstream, response);
    else if (key === evaluationApiKey) stream(evaluationReplyTo(body), response);
    else stream(replyTo(body), response);
}

function sendError(response: ServerResponse, status: number, type: string, message: string): void {
    send(response, status, { type: 'error', error: { type, message } });
}

function stream(reply: StreamedReply, response: ServerResponse): void {
    requestCount += 1;
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    response.end(streamOf(reply, String(requestCount)));
}

function evaluationReplyTo(request: MessagesRequest): StreamedReply {
    if (isJudgeRequest(request)) return { text: verdictOf(request) };
    const scenario = SCENARIOS[current];
    if (scenario?.evaluatedReplies !== undefined) return streamedOf(scenario.evaluatedReplies[positionOf(request).step] ?? UNSCRIPTED_REPLY, request);
    return scenario?.evaluatedAnswer === undefined ? UNSCRIPTED_REPLY : { text: scenario.evaluatedAnswer };
}

function replyTo(request: MessagesRequest): StreamedReply {
    if (!hasTools(request)) return TITLE_REPLY;
    const { turn, step } = positionOf(request);
    return streamedOf(SCENARIOS[current]?.turns[turn]?.[step] ?? UNSCRIPTED_REPLY, request);
}

function streamedOf(reply: Reply, request: MessagesRequest): StreamedReply {
    if ('offer' in reply) return { text: [...listedToolsOf(request), reply.offer].join('\n\n') };
    if (!('conclusion' in reply)) return reply;
    const followUp = reply.followUp === undefined ? '' : `\n\n${reply.followUp}`;
    return { text: `${reply.conclusion}\n\n${lastToolResultOf(request)}${followUp}` };
}

type ListedTool = { name: string; title?: string; description?: string };

function listedToolsOf(request: MessagesRequest): string[] {
    const tools = JSON.parse(lastToolResultOf(request)) as ListedTool[];
    return tools.map(tool => `Je propose l'outil « ${tool.title ?? tool.name} » : ${tool.description ?? ''}`);
}

async function readJson(request: IncomingMessage): Promise<unknown> {
    const text = await readText(request);
    return text === '' ? {} : JSON.parse(text);
}

async function readText(request: IncomingMessage): Promise<string> {
    const chunks: Buffer[] = [];
    for await (const chunk of request as AsyncIterable<Buffer>) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf8');
}

function send(response: ServerResponse, status: number, body: unknown): void {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
}
