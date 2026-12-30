import { isJsonObject, type Json, type JsonObject } from '../../../shared/json.ts';
import type { CompanyTool } from './company-tool.ts';

// What the assistant may adapt in a company tool's toolset: the rest is the access the IT prepared.
const NOT_ACCESS = new Set(['tools', 'instruction']);

// A toolset with one of these reaches something outside the agent; without any, it only works on the agent's own
// files or computes, which every agent may do.
const ACCESS_FIELDS = ['remote', 'url', 'command', 'ref', 'headers', 'env', 'api_config', 'webhook_config', 'endpoint'];
const TYPES_WITH_ACCESS = new Set(['mcp', 'mcp_catalog', 'api', 'openapi', 'a2a', 'webhook']);

const ENV_REFERENCE = /\$\{env\.([A-Za-z_][A-Za-z0-9_]*)\}/g;

export const carriesAccess = (toolset: JsonObject): boolean =>
    (typeof toolset.type === 'string' && TYPES_WITH_ACCESS.has(toolset.type)) ||
    ACCESS_FIELDS.some(field => toolset[field] !== undefined) ||
    hasScriptEnv(toolset);

// Each command of a `script` toolset has its own environment.
const hasScriptEnv = ({ shell }: JsonObject): boolean =>
    isJsonObject(shell) && Object.values(shell).some(command => isJsonObject(command) && command.env !== undefined && !onlyPassesOn(command.env));

// A command already inherits the whole environment of the agent: an entry that gives a variable its own value, under
// its own name, adds nothing to it.
const onlyPassesOn = (env: Json): boolean => isJsonObject(env) && Object.entries(env).every(([name, value]) => value === `\${env.${name}}`);

/** The company tool whose access the toolset copies exactly, whatever tools and instruction it keeps. */
export function findCompanyToolOf(toolset: JsonObject, tools: CompanyTool[]): CompanyTool | undefined {
    const access = canonical(accessOf(toolset));
    return tools.find(tool => canonical(accessOf(tool.toolset)) === access);
}

/** A header or environment value that names no variable: a key written in the definition instead of given by the IT. */
export const holdsKeyOfItsOwn = (toolset: JsonObject): boolean => secretValuesOf(toolset).some(value => !value.includes('${env.'));

/** The variables whose values the IT enters for the toolset. */
export const variablesOf = (toolset: JsonObject): string[] => [...new Set([...JSON.stringify(toolset).matchAll(ENV_REFERENCE)].map(match => match[1] ?? ''))];

const accessOf = (toolset: JsonObject): JsonObject => Object.fromEntries(Object.entries(toolset).filter(([field]) => !NOT_ACCESS.has(field)));

// Key order must not tell two identical toolsets apart.
function canonical(value: Json): string {
    if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
    if (isJsonObject(value)) {
        const fields = Object.keys(value).sort();
        return `{${fields.map(field => `${JSON.stringify(field)}:${canonical(value[field] ?? null)}`).join(',')}}`;
    }
    return JSON.stringify(value);
}

function secretValuesOf(value: Json): string[] {
    if (Array.isArray(value)) return value.flatMap(secretValuesOf);
    if (!isJsonObject(value)) return [];
    return Object.entries(value).flatMap(([field, inner]) =>
        (field === 'headers' || field === 'env') && isJsonObject(inner) ? Object.values(inner).map(String) : secretValuesOf(inner)
    );
}
