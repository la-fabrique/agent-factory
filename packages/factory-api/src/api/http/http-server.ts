import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

// false: the request is not for this handler and goes to the next one.
export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<boolean>;

export function createHttpServer(handlers: RequestHandler[]): Server {
    return createServer((request, response) => {
        dispatch(request, response, handlers).catch(error => {
            if (!response.headersSent) response.writeHead(500, { 'content-type': 'text/plain' });
            response.end(String(error));
        });
    });
}

export const sendJson = (response: ServerResponse, status: number, body: object): void => {
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
};

// A change to a requested tool is a few lines of text: anything larger is not one.
const MAX_BODY_BYTES = 64 * 1024;

/** The request's JSON body; undefined when it is missing, too large or not JSON. */
export async function readJson(request: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request) {
        size += (chunk as Buffer).length;
        if (size > MAX_BODY_BYTES) return undefined;
        chunks.push(chunk as Buffer);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
        return undefined;
    }
}

export const pathOf = (request: IncomingMessage): string => new URL(request.url ?? '/', 'http://factory-api').pathname;

async function dispatch(request: IncomingMessage, response: ServerResponse, handlers: RequestHandler[]): Promise<void> {
    if (pathOf(request) === '/health') {
        response.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
        return;
    }
    for (const handle of handlers) {
        if (await handle(request, response)) return;
    }
    response.writeHead(404).end();
}
