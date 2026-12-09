import { type FollowToolRequests, isRequestState, type ToolChange } from '../../modules/tool-requests/index.ts';
import { pathOf, type RequestHandler, readJson, sendJson } from '../http/index.ts';

const TOOL_REQUESTS = '/api/tool-requests';
const TOOL_REQUEST = /^\/api\/tool-requests\/([^/]+)$/;

type Response = Parameters<RequestHandler>[1];

// Anyone follows the requested tools, makes one more precise and says where it stands; 503 when the agent registry,
// which keeps them, does not answer.
export function createToolRequestsHandler(followToolRequests: FollowToolRequests): RequestHandler {
    return async (request, response) => {
        const path = pathOf(request);
        const match = TOOL_REQUEST.exec(path);
        if (path !== TOOL_REQUESTS && match === null) return false;
        const name = match === null ? undefined : decoded(match[1]);
        if (match !== null && name === undefined) {
            sendJson(response, 404, { error: 'introuvable' });
            return true;
        }
        try {
            if (name === undefined && request.method === 'GET') sendJson(response, 200, { tools: await followToolRequests.browse() });
            else if (name !== undefined && request.method === 'GET') await open(followToolRequests, name, response);
            else if (name !== undefined && request.method === 'PATCH') await change(followToolRequests, name, await readJson(request), response);
            else response.writeHead(405, { allow: name === undefined ? 'GET' : 'GET, PATCH' }).end();
        } catch (error) {
            sendJson(response, 503, { error: error instanceof Error ? error.message : String(error) });
        }
        return true;
    };
}

async function open(followToolRequests: FollowToolRequests, name: string, response: Response): Promise<void> {
    const opened = await followToolRequests.open(name);
    if (opened === undefined) sendJson(response, 404, { error: `aucun outil « ${name} »` });
    else sendJson(response, 200, opened);
}

async function change(followToolRequests: FollowToolRequests, name: string, body: unknown, response: Response): Promise<void> {
    const toolChange = toolChangeOf(body);
    if (toolChange === undefined) {
        sendJson(response, 400, { error: 'changement attendu : { "description": "…" } ou { "state": "requested" | "being-built" | "refused" }' });
        return;
    }
    const outcome = await followToolRequests.change(name, toolChange);
    if (outcome === undefined) sendJson(response, 404, { error: `aucun outil « ${name} »` });
    else if (outcome.status === 'refused') sendJson(response, 409, { error: outcome.reason });
    else sendJson(response, 200, { tool: outcome.tool });
}

function toolChangeOf(body: unknown): ToolChange | undefined {
    if (typeof body !== 'object' || body === null) return undefined;
    if ('description' in body && typeof body.description === 'string') return { description: body.description };
    if ('state' in body && isRequestState(body.state)) return { state: body.state };
    return undefined;
}

function decoded(part: string | undefined): string | undefined {
    try {
        return part === undefined ? undefined : decodeURIComponent(part);
    } catch {
        return undefined;
    }
}
