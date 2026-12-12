import type { JsonObject } from '../../../shared/json.ts';
import { type CompanyTool, isOfferedTo } from './company-tool.ts';
import { carriesAccess, findCompanyToolOf, holdsKeyOfItsOwn } from './toolset-access.ts';

/** A toolset of a definition, and where it is declared, to tell Paul which one is refused. */
export type LocatedToolset = { declaredIn: string; toolset: JsonObject };

/** The company tools a definition uses, and why each toolset that carries access matches none. */
export type ToolsetsVerdict = { used: CompanyTool[]; refusals: string[] };

export function checkToolsets(toolsets: LocatedToolset[], tools: CompanyTool[]): ToolsetsVerdict {
    const used = new Map<string, CompanyTool>();
    const refusals: string[] = [];
    for (const { declaredIn, toolset } of toolsets.filter(({ toolset }) => carriesAccess(toolset))) {
        const tool = findCompanyToolOf(toolset, tools);
        if (tool !== undefined) used.set(tool.name, tool);
        else
            refusals.push(
                `${declaredIn}: ${holdsKeyOfItsOwn(toolset) ? 'a key only comes from the IT, never from the definition' : 'the IT has not prepared this tool'}`
            );
    }
    return { used: [...used.values()], refusals };
}

/** Why each company tool the definition uses is refused to its creator: the IT prepared it for other teams, or for none yet. */
export const outsideTeamsRefusals = (used: CompanyTool[], creatorTeams: string[]): string[] =>
    used
        .filter(tool => !isOfferedTo(tool, creatorTeams))
        .map(tool =>
            tool.teams.length === 0 ? `the IT has not given the tool « ${tool.title} » to any team yet` : `your team may not use the tool « ${tool.title} »`
        );
