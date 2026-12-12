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

/** What the assistant reads of a company tool: its toolset to copy as is, which names its access by `${env.X}` only. */
export type PreparedTool = CompanyToolSummary & { toolset: JsonObject };

export const isOfferedTo = (tool: CompanyTool, teams: string[]): boolean => tool.teams.some(team => teams.includes(team));

/** The tools of these teams first: of two tools the IT prepared with the same access, a creator uses the one of his team. */
export const offeredFirst = (tools: CompanyTool[], teams: string[]): CompanyTool[] => [
    ...tools.filter(tool => isOfferedTo(tool, teams)),
    ...tools.filter(tool => !isOfferedTo(tool, teams))
];

export const summaryOf = ({ name, title, description }: CompanyTool): CompanyToolSummary => ({ name, title, description });

export const asPreparedTool = (tool: CompanyTool): PreparedTool => ({ ...summaryOf(tool), toolset: tool.toolset });
