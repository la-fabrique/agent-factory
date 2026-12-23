import type { AgentWorkspaces, ReadWorkspace } from '../../modules/workspaces/index.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';
import { sendUnknownAgent } from './unknown-agent.ts';

const FILES = /^\/api\/agents\/([^/]+)\/files(?:\/(.+))?$/;

// Read-only: Paul follows the workspace in the factory and an evaluator reads it, only the assistant changes it.
export function createWorkspaceHandler(readWorkspace: ReadWorkspace, workspaces: AgentWorkspaces): RequestHandler {
    return async (request, response) => {
        const match = FILES.exec(pathOf(request));
        if (match === null) return false;
        if (request.method !== 'GET') {
            response.writeHead(405, { allow: 'GET' }).end();
            return true;
        }
        const agent = decoded(match[1]);
        const path = match[2] === undefined ? undefined : decoded(match[2]);
        if (!agent || path === '') return notFound(response);
        try {
            return await sendWorkspace(response, agent, path);
        } catch (error) {
            console.error(`factory-api : lecture des fichiers de l'agent ${agent} : ${error instanceof Error ? error.message : error}`);
            return unreadable(response, agent);
        }
    };

    async function sendWorkspace(response: Parameters<RequestHandler>[1], agent: string, path: string | undefined): Promise<true> {
        if (path === undefined) {
            const read = await workspaces.readUnderUid(agent, () => readWorkspace.files(agent));
            if (read === undefined) return unknownAgent(response, agent);
            const { uid, value: files } = read;
            return files === undefined ? unreadable(response, agent) : send(response, { agent, uid, files });
        }
        const read = await workspaces.readUnderUid(agent, () => readWorkspace.file(agent, path));
        if (read === undefined) return unknownAgent(response, agent);
        const { uid, value: content } = read;
        return content === undefined
            ? notFound(response, `aucun fichier « ${path} » pour l'agent « ${agent} »`)
            : send(response, { agent, uid, path, content });
    }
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

// The agent is known but its files are not: an empty list would pass for an agent without files.
function unreadable(response: Parameters<RequestHandler>[1], agent: string): true {
    sendJson(response, 503, { error: `les fichiers de l'agent « ${agent} » ne peuvent pas être lus pour le moment` });
    return true;
}

function unknownAgent(response: Parameters<RequestHandler>[1], agent: string): true {
    sendUnknownAgent(response, `aucun agent « ${agent} »`);
    return true;
}
