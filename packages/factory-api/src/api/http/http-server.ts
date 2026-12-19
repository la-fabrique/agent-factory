import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { type AccessTokenCheck, rolesOf } from '../../shared/keycloak-access-token.ts';

// false: the request is not for this handler and goes to the next one.
export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<boolean>;

/**
 * What a request to the /api routes and to the assistant's tools must carry: a person's valid token, with this realm
 * role. alsoOpenTo: the routes (a path and what is under it) that the holders of another role reach too.
 */
export type ApiAccess = { checkAccessToken: AccessTokenCheck; requiredRole: string; alsoOpenTo?: { role: string; path: string }[] };

/** The /api routes and the assistant's tools answer only a signed-in person who holds a role the route accepts. */
export function createHttpServer(handlers: RequestHandler[], api: ApiAccess): Server {
    return createServer((request, response) => {
        dispatch(request, response, handlers, api).catch(error => {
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

export const TOO_LARGE = Symbol('too large');

/** The request's JSON body; undefined when it is missing, too large or not JSON. */
export async function readJson(request: IncomingMessage): Promise<unknown> {
    const body = await readJsonWithin(request, MAX_BODY_BYTES);
    return body === TOO_LARGE ? undefined : body;
}

/** The request's JSON body; undefined when it is missing or not JSON, TOO_LARGE beyond maxBytes. */
export async function readJsonWithin(request: IncomingMessage, maxBytes: number): Promise<unknown> {
    const chunks: Buffer[] = [];
    let size = 0;
    // A body too large is read to its end without being kept: closing the request early would cut the answer too.
    for await (const chunk of request) {
        size += (chunk as Buffer).length;
        if (size <= maxBytes) chunks.push(chunk as Buffer);
    }
    if (size > maxBytes) return TOO_LARGE;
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

async function dispatch(request: IncomingMessage, response: ServerResponse, handlers: RequestHandler[], api: ApiAccess): Promise<void> {
    const path = pathOf(request);
    if (path === '/health') {
        response.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
        return;
    }
    if (requiresSignIn(path) && !((await isSignedIn(request, response, api.checkAccessToken)) && holdsRole(request, response, rolesFor(path, api)))) return;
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

const rolesFor = (path: string, api: ApiAccess): string[] => [
    api.requiredRole,
    ...(api.alsoOpenTo ?? []).filter(open => path === open.path || path.startsWith(`${open.path}/`)).map(open => open.role)
];

/** Answers the request itself (403) unless the signed-in person holds one of the roles. */
function holdsRole(request: IncomingMessage, response: ServerResponse, roles: string[]): boolean {
    const held = rolesOf(request.headers.authorization);
    if (roles.some(role => held.includes(role))) return true;
    sendJson(response, 403, { error: `Accès réservé aux personnes qui ont le rôle ${roles.map(role => `« ${role} »`).join(' ou ')}` });
    return false;
}
