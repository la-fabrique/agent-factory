import { type AgentState, type DeclareAgentReady, type DeleteAgent, isAgentState, type ListAgents, type ListToDo } from '../../modules/agents/index.ts';
import { pathOf, queryOf, type RequestHandler, sendJson } from '../http/index.ts';

export type AgentsUseCases = { listAgents: ListAgents; listToDo: ListToDo; declareAgentReady: DeclareAgentReady; deleteAgent: DeleteAgent };

// The company's chat opens a new conversation with the agent its link names; unset, no agent opens in the chat.
type ChatSettings = { chatUrl?: string };

const AGENTS = '/api/agents';
const TO_DO = '/api/to-do';
const READY = /^\/api\/agents\/([^/]+)\/ready$/;
const AGENT = /^\/api\/agents\/([^/]+)$/;

export function createAgentsHandler(useCases: AgentsUseCases, settings: ChatSettings): RequestHandler {
    return async (request, response) => {
        const path = pathOf(request);
        if (request.method === 'GET' && path === AGENTS) {
            const state = queryOf(request).get('state') ?? undefined;
            if (state !== undefined && !isAgentState(state)) {
                sendJson(response, 400, { error: `unknown agent state: ${state}` });
                return true;
            }
            await listAgents(useCases.listAgents, settings, response, state);
            return true;
        }
        if (request.method === 'GET' && path === TO_DO) {
            await listToDo(useCases.listToDo, response);
            return true;
        }
        const deletion = request.method === 'DELETE' ? AGENT.exec(path) : null;
        if (deletion !== null) {
            await deleteAgent(useCases.deleteAgent, decodeURIComponent(deletion[1] ?? ''), response);
            return true;
        }
        const match = request.method === 'POST' ? READY.exec(path) : null;
        if (match === null) return false;
        const declaration = await useCases.declareAgentReady.execute(decodeURIComponent(match[1] ?? ''));
        sendJson(response, declaration.status === 'ready' ? 200 : 409, declaration);
        return true;
    };
}

async function deleteAgent(useCase: DeleteAgent, name: string, response: Parameters<RequestHandler>[1]): Promise<void> {
    try {
        const deletion = await useCase.execute(name);
        sendJson(response, deletion.status === 'deleted' ? 200 : 409, deletion);
    } catch (error) {
        sendJson(response, 503, { error: error instanceof Error ? error.message : String(error) });
    }
}

async function listAgents(
    useCase: ListAgents,
    { chatUrl }: ChatSettings,
    response: Parameters<RequestHandler>[1],
    state: AgentState | undefined
): Promise<void> {
    try {
        const agents = (await useCase.execute({ state })).map(agent =>
            agent.state === 'published' && chatUrl !== undefined ? { ...agent, chatLink: chatLinkOf(chatUrl, agent.name) } : agent
        );
        sendJson(response, 200, { agents });
    } catch (error) {
        sendJson(response, 503, { error: error instanceof Error ? error.message : String(error) });
    }
}

async function listToDo(useCase: ListToDo, response: Parameters<RequestHandler>[1]): Promise<void> {
    try {
        sendJson(response, 200, { toDo: await useCase.execute() });
    } catch (error) {
        sendJson(response, 503, { error: error instanceof Error ? error.message : String(error) });
    }
}

function chatLinkOf(chatUrl: string, agent: string): string {
    const link = new URL(chatUrl);
    link.searchParams.set('agent', agent);
    return link.href;
}
