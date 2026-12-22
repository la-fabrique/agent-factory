import type { IncomingMessage } from 'node:http';
import { type ListCompanyTools, summaryOf } from '../../modules/catalog/index.ts';
import type { ReadAgentTools } from '../../modules/definitions/index.ts';
import type { AgentWorkspaces } from '../../modules/workspaces/index.ts';
import { groupsOf } from '../../shared/keycloak-access-token.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';
import { sendUnknownAgent } from './unknown-agent.ts';

export type CompanyToolsUseCases = { listCompanyTools: ListCompanyTools; readAgentTools: ReadAgentTools; workspaces: AgentWorkspaces };

const COMPANY_TOOLS = '/api/company-tools';
const COMPANY_TOOL = /^\/api\/company-tools\/([^/]+)$/;
const AGENT_TOOLS = /^\/api\/agents\/([^/]+)\/tools$/;

// A creator sees the tools of his teams only, by their name: never their toolset, which holds their access. 503 when
// the agent registry does not answer: the factory says the list is unavailable, not that it is empty.
export function createCompanyToolsHandler(useCases: CompanyToolsUseCases): RequestHandler {
    return async (request, response) => {
        if (request.method !== 'GET') return false;
        const path = pathOf(request);
        const tool = COMPANY_TOOL.exec(path);
        const agent = AGENT_TOOLS.exec(path);
        if (path !== COMPANY_TOOLS && tool === null && agent === null) return false;
        try {
            if (path === COMPANY_TOOLS) sendJson(response, 200, { tools: (await toolsOfTeams(useCases, request)).map(summaryOf) });
            else if (tool !== null) await sendTool(useCases, request, decodeURIComponent(tool[1] ?? ''), response);
            else await sendAgentTools(useCases, decodeURIComponent(agent?.[1] ?? ''), response);
        } catch (error) {
            sendJson(response, 503, { error: error instanceof Error ? error.message : String(error) });
        }
        return true;
    };
}

const toolsOfTeams = (useCases: CompanyToolsUseCases, request: IncomingMessage) => useCases.listCompanyTools.ofTeams(groupsOf(request.headers.authorization));

async function sendTool(useCases: CompanyToolsUseCases, request: IncomingMessage, name: string, response: Parameters<RequestHandler>[1]): Promise<void> {
    const tool = (await toolsOfTeams(useCases, request)).find(candidate => candidate.name === name);
    if (tool === undefined) return sendJson(response, 404, { error: `no tool « ${name} » for your teams` });
    sendJson(response, 200, { tool: summaryOf(tool), agents: await useCases.readAgentTools.agentsUsing(name) });
}

async function sendAgentTools(useCases: CompanyToolsUseCases, agent: string, response: Parameters<RequestHandler>[1]): Promise<void> {
    const read = await useCases.workspaces.readUnderUid(agent, () => useCases.readAgentTools.toolsOf(agent));
    if (read === undefined) return sendUnknownAgent(response, `no agent « ${agent} »`);
    const { uid, value: tools } = read;
    // The agent is known but its definition is not: an empty list would pass for an agent without tools.
    if (tools === undefined) return sendJson(response, 503, { error: `the tools of the agent « ${agent} » cannot be read now` });
    sendJson(response, 200, { uid, tools });
}
