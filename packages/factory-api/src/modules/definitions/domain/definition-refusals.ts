import { isJsonObject, type Json } from '../../../shared/json.ts';
import { findExternalAgentReferences } from './agent-references.ts';
import { findFlavorRefusals } from './definition-toolsets.ts';

const LLM_ACCESS_FIELDS = ['base_url', 'token_key', 'auth', 'unload_api'];

// Addresses that Docker Agent reads among the free options of a model or a provider.
const LLM_ACCESS_OPTIONS = ['unload_api', 'endpoint_url'];

/** Why the definition is refused whatever the company tools are: it reaches something the IT has not prepared. */
export const findDefinitionRefusals = (definition: Json): string[] => [
    ...findFlavorRefusals(definition),
    ...findExternalAgentReferences(definition),
    ...findLlmAccessRefusals(definition),
    ...findEvaluatorRefusals(definition),
    ...findRemoteSkills(definition)
];

// Entries that no agent names are checked too: Docker Agent also reaches a model through a fallback, a toolset or a
// skill, and an entry of `providers:` named like a built-in provider replaces its address.
function findLlmAccessRefusals(definition: Json): string[] {
    if (!isJsonObject(definition)) return [];
    return (['models', 'providers'] as const).flatMap(section =>
        entriesOf(definition[section]).flatMap(([name, entry]) =>
            llmAccessIn(entry).map(field => `section ${section} « ${name} »: the access to the LLM only comes from the IT, remove ${field}`)
        )
    );
}

function llmAccessIn(entry: Json): string[] {
    if (!isJsonObject(entry)) return [];
    const { provider_opts: options } = entry;
    return [
        ...LLM_ACCESS_FIELDS.filter(field => entry[field] !== undefined),
        ...LLM_ACCESS_OPTIONS.filter(option => isJsonObject(options) && options[option] !== undefined).map(option => `provider_opts.${option}`)
    ];
}

// An evaluator calls a model of its own while the agent runs, at an address and with a key that its entry can choose.
const findEvaluatorRefusals = (definition: Json): string[] =>
    isJsonObject(definition) && definition.evaluators !== undefined ? ['section evaluators: a definition cannot have evaluators, remove this section'] : [];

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
