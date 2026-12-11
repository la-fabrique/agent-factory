import { isJsonObject, type Json } from '../../../shared/json.ts';

// The providers the platform's LLM serves: another one would reach an LLM that knows none of the agent's keys.
const SERVED_PROVIDERS = ['anthropic'];

/** One provider: the agent's key is valid at the platform's LLM, which serves a single one. */
export type LlmAccess = { provider: string; models: string[] };

export type LlmAccessOutcome = { ok: true; access: LlmAccess } | { ok: false; reason: string };

// The LLM receives the resolved model name (claude-haiku-5-5), never the alias of the definition (haiku): the key is
// limited to those names. A reference is an entry of `models` or an inline "provider/model".
export function llmAccessOf(definition: Json): LlmAccessOutcome {
    const agents = isJsonObject(definition) && isJsonObject(definition.agents) ? definition.agents : {};
    const declared = isJsonObject(definition) && isJsonObject(definition.models) ? definition.models : {};
    const resolved = Object.values(agents).map(agent => resolve(isJsonObject(agent) ? agent.model : undefined, declared));
    const reasons = resolved.flatMap(model => (typeof model === 'string' ? [model] : []));
    if (reasons.length > 0) return { ok: false, reason: reasons.join(' ; ') };
    const models = resolved.flatMap(model => (typeof model === 'string' ? [] : [model]));
    if (models.length === 0) return { ok: false, reason: 'la définition ne nomme aucun modèle' };
    const unsupported = models.find(({ provider }) => !SERVED_PROVIDERS.includes(provider));
    if (unsupported !== undefined) {
        return {
            ok: false,
            reason: `fournisseur « ${unsupported.provider} » non pris en charge par le LLM de la plateforme : ${SERVED_PROVIDERS.join(', ')} seulement`
        };
    }
    return { ok: true, access: { provider: models[0]?.provider ?? '', models: [...new Set(models.map(m => m.model))] } };
}

function resolve(reference: Json | undefined, declared: Record<string, Json>): { provider: string; model: string } | string {
    if (typeof reference !== 'string' || reference === '') return 'un agent de la définition ne nomme pas de modèle';
    const entry = declared[reference];
    if (isJsonObject(entry) && typeof entry.provider === 'string' && typeof entry.model === 'string') return { provider: entry.provider, model: entry.model };
    const slash = reference.indexOf('/');
    if (slash > 0 && slash < reference.length - 1) return { provider: reference.slice(0, slash), model: reference.slice(slash + 1) };
    return `modèle « ${reference} » : ni décrit dans models, ni de la forme fournisseur/modèle`;
}
