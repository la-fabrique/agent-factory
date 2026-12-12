import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AccessTokenCheck } from '../../shared/keycloak-access-token.ts';

// false: the request is not for this handler and goes to the next one.
export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<boolean>;

/** The /api routes and the assistant's tools answer only a request carrying a valid token of a signed-in person. */
export function createHttpServer(handlers: RequestHandler[], api: { checkAccessToken: AccessTokenCheck }): Server {
    return createServer((request, response) => {
        dispatch(request, response, handlers, api.checkAccessToken).catch(error => {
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

const urlOf = (request: IncomingMessage): URL => new URL(request.url ?? '/', 'http://factory-api');

export const pathOf = (request: IncomingMessage): string => urlOf(request).pathname;

export const queryOf = (request: IncomingMessage): URLSearchParams => urlOf(request).searchParams;

// The assistant's tools act for the creator whose token the assistant relays.
const requiresSignIn = (path: string): boolean => path === '/mcp' || path === '/api' || path.startsWith('/api/');

async function dispatch(request: IncomingMessage, response: ServerResponse, handlers: RequestHandler[], checkAccessToken: AccessTokenCheck): Promise<void> {
    const path = pathOf(request);
    if (path === '/health') {
        response.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
        return;
    }
    if (requiresSignIn(path) && !(await isSignedIn(request, response, checkAccessToken))) return;
    for (const handle of handlers) {
        if (await handle(request, response)) return;
    }
    response.writeHead(404).end();
}

/** Answers the request itself (401, or 503 when Keycloak cannot be asked) unless it carries a valid token. */
async function isSignedIn(request: IncomingMessage, response: ServerResponse, checkAccessToken: AccessTokenCheck): Promise<boolean> {
    try {
        if ((await checkAccessToken(request.headers.authorization)) === 'valid') return true;
        response.setHeader('www-authenticate', 'Bearer');
        sendJson(response, 401, { error: 'Connexion requise' });
    } catch (error) {
        sendJson(response, 503, { error: error instanceof Error ? error.message : String(error) });
    }
    return false;
}
