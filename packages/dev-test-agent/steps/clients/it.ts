// The company's IT, outside the factory: it prepares the company tools in the agent registry, for some teams, and
// enters their access in the vault. The test runner stands in for Jean, who holds the resource-admin role.
import { applyAsIt, removeCompanyTool, removeScenarioCompanyTools } from './agent-registry.ts';
import { accessMount } from './vault.ts';

const TEAMS = 'la-fabrique.github.io/groups';

const companyToolAccess = accessMount({ mount: 'company-tools', role: 'resource-admin', person: 'jean' });

export type Toolset = Record<string, unknown>;

/** A remote MCP server, as the assistant writes it in a definition: the toolset of a prepared company tool. */
export const remoteMcp = (url: string, headers?: Record<string, string>): Toolset => ({
    type: 'mcp',
    allow_private_ips: true,
    remote: { url, transport_type: 'streamable', ...(headers === undefined ? {} : { headers }) }
});

export type CompanyTool = { name: string; title: string; description: string; toolset: Toolset };

export async function prepareCompanyTool(tool: CompanyTool, teams: string[]): Promise<void> {
    const { name, title, description, toolset } = tool;
    await applyAsIt({ kind: 'CompanyTool', metadata: { name, annotations: { [TEAMS]: teams.join(',') } }, spec: { title, description, toolset } });
}

/** A validated MCP server is a company tool the IT prepared for the HR team, where the scenarios put Paul. */
export async function validateMcpServer(name: string): Promise<void> {
    await prepareCompanyTool({ name, title: name, description: `Le serveur MCP ${name}`, toolset: remoteMcp(`http://${name}.dev.internal/mcp`) }, [
        'human-resources'
    ]);
}

export async function withdrawCompanyTool(name: string): Promise<void> {
    await removeCompanyTool(name);
}

// A tool withdrawn by a scenario is no longer in the registry: its access is removed all the same.
const enteredByScenarios = new Set<string>();

/** Enters the values of a company tool's variables, as the IT does in the vault. */
export async function enterAccess(tool: string, values: Record<string, string>): Promise<void> {
    enteredByScenarios.add(tool);
    await companyToolAccess.enter(tool, values);
}

export const removeAccess = (tool: string): Promise<void> => companyToolAccess.remove(tool);

/** Removes what scenarios prepared, in the registry and in the vault: the company's own tools stay. */
export async function removeScenarioTools(): Promise<void> {
    for (const tool of new Set([...(await removeScenarioCompanyTools()), ...enteredByScenarios])) await removeAccess(tool);
    enteredByScenarios.clear();
}
