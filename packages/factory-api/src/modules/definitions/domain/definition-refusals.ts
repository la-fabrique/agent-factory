import { isJsonObject, type Json } from '../../../shared/json.ts';
import { findExternalAgentReferences } from './agent-references.ts';
import { findFlavorRefusals } from './definition-toolsets.ts';

const LLM_ACCESS_FIELDS = ['base_url', 'token_key'] as const;

/** Why the definition is refused whatever the company tools are: it reaches something the IT has not prepared. */
export const findDefinitionRefusals = (definition: Json): string[] => [
    ...findFlavorRefusals(definition),
    ...findExternalAgentReferences(definition),
    ...findLlmAccessRefusals(definition),
    ...findRemoteSkills(definition)
];

// Entries that no agent names are checked too: Docker Agent also reaches a model through a fallback, a toolset or a
// skill, and an entry of `providers:` named like a built-in provider replaces its address.
function findLlmAccessRefusals(definition: Json): string[] {
    if (!isJsonObject(definition)) return [];
    return (['models', 'providers'] as const).flatMap(section =>
        entriesOf(definition[section]).flatMap(([name, entry]) =>
            LLM_ACCESS_FIELDS.filter(field => isJsonObject(entry) && entry[field] !== undefined).map(
                field => `section ${section} « ${name} »: the access to the LLM only comes from the IT, remove ${field}`
            )
        )
    );
}

// The instructions of a remote skill can change after the agent is published.
function findRemoteSkills(definition: Json): string[] {
    if (!isJsonObject(definition)) return [];
    const declared: [string, Json | undefined][] = [
        ...entriesOf(definition.agents).map(([agent, config]): [string, Json | undefined] => [
            `agent « ${agent} »`,
            isJsonObject(config) ? config.skills : undefined
        ]),
        ...entriesOf(definition.skills).map(([group, skills]): [string, Json] => [`section skills « ${group} »`, skills])
    ];
    return declared.flatMap(([declaredIn, skills]) =>
        (Array.isArray(skills) ? skills : [])
            .filter(isRemoteSource)
            .map(source => `${declaredIn}: the skills of « ${source} » come from outside the definition, write them in it instead`)
    );
}

const isRemoteSource = (skill: Json): skill is string => typeof skill === 'string' && /^https?:\/\//.test(skill);

const entriesOf = (section: Json | undefined): [string, Json][] => (isJsonObject(section) ? Object.entries(section) : []);
