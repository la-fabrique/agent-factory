import type { JsonObject } from '../../../shared/json.ts';

/** A tool the IT prepared, with the access it needs, for the teams that may build an agent with it. */
export type CompanyTool = {
    name: string;
    title: string;
    description: string;
    toolset: JsonObject;
    teams: string[];
};

/** What a creator reads of a company tool: never its toolset, which holds its access. */
export type CompanyToolSummary = Pick<CompanyTool, 'name' | 'title' | 'description'>;

/** An MCP server the company prepared, as the assistant writes it in a definition: a remote toolset to its URL. */
export type ValidatedMcpServer = CompanyToolSummary & { url: string };

export const isOfferedTo = (tool: CompanyTool, teams: string[]): boolean => tool.teams.some(team => teams.includes(team));

export const summaryOf = ({ name, title, description }: CompanyTool): CompanyToolSummary => ({ name, title, description });

export function asValidatedMcpServer(tool: CompanyTool): ValidatedMcpServer | undefined {
    const { type, remote } = tool.toolset;
    if (type !== 'mcp' || typeof remote !== 'object' || remote === null || Array.isArray(remote) || typeof remote.url !== 'string') return undefined;
    return { ...summaryOf(tool), url: remote.url };
}
