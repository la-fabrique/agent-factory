import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AccessTokenCheck } from '../../shared/keycloak-client-token.ts';

// false: the request is not for this handler and goes to the next one.
export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<boolean>;

/** Every route but /health answers only a request carrying a valid token of the factory's client. */
export function createHttpServer(handlers: RequestHandler[], checkAccessToken: AccessTokenCheck): Server {
    return createServer((request, response) => {
        dispatch(request, response, handlers, checkAccessToken).catch(error => {
            if (!response.headersSent) response.writeHead(500, { 'content-type': 'text/plain' });
            response.end(String(error));
        });
    });
}

export const sendJson = (response: ServerResponse, status: number, body: object): void => {
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
};

// A few hundred examples at most: anything larger is not an evaluation request.
const MAX_BODY_BYTES = 1024 * 1024;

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

export const pathOf = (request: IncomingMessage): string => new URL(request.url ?? '/', 'http://evaluator-runner').pathname;

async function dispatch(request: IncomingMessage, response: ServerResponse, handlers: RequestHandler[], checkAccessToken: AccessTokenCheck): Promise<void> {
    if (pathOf(request) === '/health') {
        response.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
        return;
    }
    if (!(await isAuthorized(request, response, checkAccessToken))) return;
    for (const handle of handlers) {
        if (await handle(request, response)) return;
    }
    response.writeHead(404).end();
}

/** Answers the request itself (401, or 503 when Keycloak cannot be asked) unless it carries a valid token. */
async function isAuthorized(request: IncomingMessage, response: ServerResponse, checkAccessToken: AccessTokenCheck): Promise<boolean> {
    try {
        if ((await checkAccessToken(request.headers.authorization)) === 'valid') return true;
        response.setHeader('www-authenticate', 'Bearer');
        sendJson(response, 401, { title: 'a token of the factory is required' });
    } catch (error) {
        sendJson(response, 503, { title: error instanceof Error ? error.message : String(error) });
    }
    return false;
}
