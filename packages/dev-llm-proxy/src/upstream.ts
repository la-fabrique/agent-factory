// With an upstream LLM, an accepted call goes to it with the upstream's own key: the agent's key never leaves the
// proxy, and the upstream key never reaches an agent.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';

export type Upstream = { url: URL; apiKey: string };

// Headers of the Messages API the upstream needs to read the call as the agent sent it.
const FORWARDED_HEADERS = ['content-type', 'accept', 'anthropic-version', 'anthropic-beta'];

export async function relay(request: IncomingMessage, body: string, upstream: Upstream, response: ServerResponse): Promise<void> {
    const target = new URL(request.url ?? '/v1/messages', upstream.url);
    const headers: Record<string, string> = { 'x-api-key': upstream.apiKey };
    for (const name of FORWARDED_HEADERS) {
        const value = request.headers[name];
        if (typeof value === 'string') headers[name] = value;
    }
    const answer = await fetch(target, { method: 'POST', headers, body });
    // fetch has already decoded the body: its encoding and length no longer apply.
    response.writeHead(answer.status, { 'content-type': answer.headers.get('content-type') ?? 'application/json' });
    if (answer.body === null) response.end();
    else Readable.fromWeb(answer.body).pipe(response);
}
