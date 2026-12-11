// What a person reads of the company tools in the factory, signed in to the factory UI with their own token.
import type { CompanyToolSummary } from './factory.ts';
import { factoryTokenOf } from './oidc.ts';

const factoryApiUrl = process.env.FACTORY_API_URL ?? 'http://localhost:8080';

/** Every byte the factory sent, to check that none of it holds the access of a tool. */
export type Shown<T> = { value: T; raw: string };

async function get<T>(person: string, path: string): Promise<Shown<T>> {
    const response = await fetch(`${factoryApiUrl}${path}`, { headers: { authorization: `Bearer ${await factoryTokenOf(person)}` } });
    const raw = await response.text();
    if (response.status !== 200) throw new Error(`factory: HTTP ${response.status} at ${path}: ${raw}`);
    return { value: JSON.parse(raw) as T, raw };
}

export async function browseCompanyTools(person: string): Promise<Shown<CompanyToolSummary[]>> {
    const { value, raw } = await get<{ tools: CompanyToolSummary[] }>(person, '/api/company-tools');
    return { value: value.tools, raw };
}

export type OpenedCompanyTool = { tool: CompanyToolSummary; agents: string[] };

export async function openCompanyTool(person: string, name: string): Promise<Shown<OpenedCompanyTool>> {
    return get<OpenedCompanyTool>(person, `/api/company-tools/${encodeURIComponent(name)}`);
}

export async function readAgentTools(person: string, agent: string): Promise<Shown<CompanyToolSummary[]>> {
    const { value, raw } = await get<{ tools: CompanyToolSummary[] }>(person, `/api/agents/${encodeURIComponent(agent)}/tools`);
    return { value: value.tools, raw };
}

/** The teams the person's factory token carries: those the company's identity provider puts them in. */
export async function teamsOf(person: string): Promise<string[]> {
    const payload = (await factoryTokenOf(person)).split('.')[1] ?? '';
    const { groups } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { groups?: string[] };
    return groups ?? [];
}
