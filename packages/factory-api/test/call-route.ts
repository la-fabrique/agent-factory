import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { RequestHandler } from '../src/api/http/index.ts';

/** Calls the handlers over HTTP, as the factory's web app and an evaluator do, without the sign-in. */
export async function callRoute(handlers: RequestHandler[], path: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> }> {
    const server = createServer(async (request, response) => {
        for (const handle of handlers) if (await handle(request, response)) return;
        response.writeHead(404).end('{}');
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
        const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, init);
        return { status: response.status, body: (await response.json()) as Record<string, unknown> };
    } finally {
        server.close();
    }
}
