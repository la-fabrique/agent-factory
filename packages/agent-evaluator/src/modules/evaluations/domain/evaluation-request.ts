import { isJsonObject, type Json, type JsonObject } from '../../../shared/json.ts';

/** The creator's question, and what the answer must say, checked by the judge. */
export type Example = { id: string; question: string; expected: string };

/** The agent to evaluate: names and references only, never a secret's value. */
export type AgentToEvaluate = {
    name: string;
    /** The image Docker Agent is taken from: the version the published agents run. */
    engineImage: string;
    /** The agent's workspace and the digest of the definition to evaluate. */
    package: { reference: string; digest: string };
    /** Names of the company tools of the definition, as in the registry. */
    tools: string[];
};

export type EvaluationRequest = { agent: AgentToEvaluate; examples: Example[] };

/** Why a request is refused: invalid, or asking for what this evaluator does not do. */
export type Refusal = { kind: 'invalid' | 'unsupported'; reason: string };

// The names the deployer accepts, so that an agent evaluated here can be published under the same name.
const NAME_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const DIGEST_PATTERN = /^(sha256:)?[0-9a-f]{64}$/;

export function requestOf(body: Json | undefined): EvaluationRequest | Refusal {
    if (!isJsonObject(body) || !isJsonObject(body.agent)) return invalid('the request names no agent');
    const unsupported = unsupportedOf(body.agent);
    if (unsupported !== undefined) return { kind: 'unsupported', reason: unsupported };
    const agent = agentOf(body.agent);
    if (typeof agent === 'string') return invalid(agent);
    const examples = examplesOf(body.examples);
    if (typeof examples === 'string') return invalid(examples);
    return { agent, examples };
}

export const isRefusal = (value: EvaluationRequest | Refusal): value is Refusal => 'kind' in value;

// This evaluator gives the agent its tools' access as values and lets it reach any address; it reads no setting.
function unsupportedOf(agent: JsonObject): string | undefined {
    if (Array.isArray(agent.requiredGuarantees) && agent.requiredGuarantees.length > 0) {
        return `this evaluator keeps none of the required guarantees: ${agent.requiredGuarantees.join(', ')}`;
    }
    if (isJsonObject(agent.settings) && Object.values(agent.settings).some(isFilled)) return 'this evaluator gives an agent no setting';
    return undefined;
}

const isFilled = (value: Json): boolean => (Array.isArray(value) ? value.length > 0 : isJsonObject(value) && Object.keys(value).length > 0);

function agentOf(agent: JsonObject): AgentToEvaluate | string {
    const { name, engine, package: workspace, tools = [] } = agent;
    if (typeof name !== 'string' || !NAME_PATTERN.test(name)) return `invalid agent name: ${JSON.stringify(name ?? null)}`;
    if (!isJsonObject(engine) || typeof engine.image !== 'string' || engine.image === '') return 'the agent names no engine image';
    if (!isJsonObject(workspace) || typeof workspace.reference !== 'string' || !NAME_PATTERN.test(workspace.reference)) {
        return 'the agent names no package reference';
    }
    if (typeof workspace.digest !== 'string' || !DIGEST_PATTERN.test(workspace.digest)) return 'the package has no sha256 digest';
    if (!Array.isArray(tools) || !tools.every(tool => typeof tool === 'string' && NAME_PATTERN.test(tool))) return 'invalid tool names';
    return {
        name,
        engineImage: engine.image,
        package: { reference: workspace.reference, digest: workspace.digest.replace(/^sha256:/, '') },
        tools: [...new Set(tools as string[])]
    };
}

function examplesOf(examples: Json | undefined): Example[] | string {
    if (!Array.isArray(examples) || examples.length === 0) return 'the request has no example';
    const parsed = examples.flatMap(example =>
        isJsonObject(example) && typeof example.id === 'string' && typeof example.question === 'string' && typeof example.expected === 'string'
            ? [{ id: example.id, question: example.question, expected: example.expected }]
            : []
    );
    if (parsed.length !== examples.length) return 'every example needs an id, a question and what the answer must say';
    if (new Set(parsed.map(example => example.id)).size !== parsed.length) return 'two examples have the same id';
    return parsed;
}

const invalid = (reason: string): Refusal => ({ kind: 'invalid', reason });
