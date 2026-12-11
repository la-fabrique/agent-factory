// The company's IT, outside the factory: it prepares the company tools in the agent registry, for some teams, and
// enters their access in the vault. The test runner stands in for it.
import { applyAsCompany, removeCompanyTool, removeScenarioCompanyTools } from './agent-registry.ts';

const vaultUrl = process.env.VAULT_URL ?? 'http://localhost:8200';
const itVaultToken = process.env.IT_VAULT_TOKEN ?? 'dev-it-vault-token';
const COMPANY_TOOLS_MOUNT = 'company-tools';
const TEAMS = 'la-fabrique.github.io/groups';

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
    await applyAsCompany({ kind: 'CompanyTool', metadata: { name, annotations: { [TEAMS]: teams.join(',') } }, spec: { title, description, toolset } });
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
    const response = await vault('POST', `data/${encodeURIComponent(tool)}`, JSON.stringify({ data: values }));
    if (!response.ok) throw new Error(`vault: access of ${tool} not entered: HTTP ${response.status} ${await response.text()}`);
}

export async function removeAccess(tool: string): Promise<void> {
    const response = await vault('DELETE', `metadata/${encodeURIComponent(tool)}`);
    if (!response.ok && response.status !== 404) throw new Error(`vault: access of ${tool} not removed: HTTP ${response.status}`);
}

/** Removes what scenarios prepared, in the registry and in the vault: the company's own tools stay. */
export async function removeScenarioTools(): Promise<void> {
    for (const tool of new Set([...(await removeScenarioCompanyTools()), ...enteredByScenarios])) await removeAccess(tool);
    enteredByScenarios.clear();
}

const vault = (method: string, path: string, body?: string): Promise<Response> =>
    fetch(`${vaultUrl}/v1/${COMPANY_TOOLS_MOUNT}/${path}`, {
        method,
        headers: { 'x-vault-token': itVaultToken, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
        ...(body === undefined ? {} : { body })
    });
