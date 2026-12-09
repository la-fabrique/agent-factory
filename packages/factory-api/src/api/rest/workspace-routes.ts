import type { ReadWorkspace } from '../../modules/workspaces/index.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';

const FILES = /^\/api\/agents\/([^/]+)\/files(?:\/(.+))?$/;

// Read-only: Paul follows the workspace in the factory, only the assistant changes it.
export function createWorkspaceHandler(readWorkspace: ReadWorkspace): RequestHandler {
    return async (request, response) => {
        const match = FILES.exec(pathOf(request));
        if (match === null) return false;
        if (request.method !== 'GET') {
            response.writeHead(405, { allow: 'GET' }).end();
            return true;
        }
        const agent = decoded(match[1]);
        const path = match[2] === undefined ? undefined : decoded(match[2]);
        if (agent === undefined || path === '') return notFound(response);
        if (path === undefined) {
            const files = await readWorkspace.files(agent);
            return files === undefined ? notFound(response, `aucun agent « ${agent} »`) : send(response, { agent, files });
        }
        const content = await readWorkspace.file(agent, path);
        return content === undefined ? notFound(response, `aucun fichier « ${path} » pour l'agent « ${agent} »`) : send(response, { agent, path, content });
    };
}

function decoded(part: string | undefined): string | undefined {
    try {
        return part === undefined ? undefined : decodeURIComponent(part);
    } catch {
        return '';
    }
}

function send(response: Parameters<RequestHandler>[1], body: object): true {
    sendJson(response, 200, body);
    return true;
}

function notFound(response: Parameters<RequestHandler>[1], error = 'introuvable'): true {
    sendJson(response, 404, { error });
    return true;
}
