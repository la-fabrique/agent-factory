// The payroll software's MCP server, without session nor stream: every request gets its JSON-RPC answer at once, as
// Streamable HTTP allows. It keeps the Authorization header of each tool call, which the scenarios read.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { SERVER_INFO, TOOLS } from './scenarios.ts';

type JsonRpcRequest = { jsonrpc?: unknown; id?: string | number; method?: unknown; params?: { name?: unknown; protocolVersion?: unknown } };
type ToolCall = { tool: string; authorization: string | null };

const calls: ToolCall[] = [];

createServer((request, response) => {
    void route(request, response).catch(error => send(response, 500, { error: String(error) }));
}).listen(Number(process.env.PORT ?? 80));

async function route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = new URL(request.url ?? '/', 'http://mock').pathname;
    if (request.method === 'GET' && path === '/health') send(response, 200, { status: 'ok' });
    else if (request.method === 'GET' && path === '/calls') send(response, 200, { calls });
    else if (request.method === 'DELETE' && path === '/calls') {
        calls.length = 0;
        send(response, 200, { calls });
    } else if (request.method === 'POST' && path === '/mcp') answer(request, JSON.parse(await readText(request)) as JsonRpcRequest, response);
    // Without a stream of its own to offer, the server refuses the GET a client may open for notifications.
    else send(response, 405, { error: `${request.method} ${path} not simulated` });
}

function answer(request: IncomingMessage, message: JsonRpcRequest, response: ServerResponse): void {
    if (message.id === undefined) {
        response.writeHead(202).end();
        return;
    }
    const result = resultOf(request, message);
    send(response, 200, 'error' in result ? { jsonrpc: '2.0', id: message.id, error: result.error } : { jsonrpc: '2.0', id: message.id, result });
}

function resultOf(request: IncomingMessage, message: JsonRpcRequest): Record<string, unknown> {
    switch (message.method) {
        case 'initialize':
            return { protocolVersion: message.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: SERVER_INFO };
        case 'ping':
            return {};
        case 'tools/list':
            return { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) };
        case 'tools/call':
            return callTool(request, String(message.params?.name));
        default:
            return { error: { code: -32601, message: `method ${String(message.method)} not simulated` } };
    }
}

function callTool(request: IncomingMessage, name: string): Record<string, unknown> {
    const tool = TOOLS.find(candidate => candidate.name === name);
    if (tool === undefined) return { error: { code: -32602, message: `unknown tool ${name}` } };
    calls.push({ tool: name, authorization: request.headers.authorization ?? null });
    return { content: [{ type: 'text', text: tool.answer }], isError: false };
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
