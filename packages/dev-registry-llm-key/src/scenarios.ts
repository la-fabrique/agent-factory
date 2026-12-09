// LLM keys of the development registry: a llm.apiKey resource per declared key, listed and written by its
// management API (/api/config/resources/llm.apiKey). No key is declared before the factory publishes an agent.

export type LlmKey = { keyHash?: string; key?: string; allowedModels?: string[] | null; metadata?: Record<string, unknown> };

export type ConfigResource = { kind: 'llm.apiKey'; id: string; value: LlmKey; source: 'file' | 'database' };

// "unreachable": the management API answers 503, as a registry that is down.
// readOnly: writes are refused with 403, as the registry does when its UI is configured read-only.
export type Scenario = { readOnly?: true } | 'unreachable';

export const DEFAULT_SCENARIO = 'dev';

export const SCENARIOS: Record<string, Scenario> = {
    dev: {},
    'read-only': { readOnly: true },
    unreachable: 'unreachable'
};

const KEY_HASH = /^sha256:[0-9a-f]{64}$/;

// Accepts the shape of the contract: exactly one of keyHash or key, optional models and metadata.
export function keyFromValue(value: unknown): LlmKey | string {
    if (typeof value !== 'object' || value === null) return 'llm.apiKey value must be an object';
    const { keyHash, key, allowedModels, metadata } = value as Record<string, unknown>;
    if ((keyHash === undefined) === (key === undefined)) return 'llm.apiKey requires exactly one of key or keyHash';
    if (keyHash !== undefined && (typeof keyHash !== 'string' || !KEY_HASH.test(keyHash))) return 'keyHash must be sha256:<hex>';
    if (key !== undefined && (typeof key !== 'string' || key === '')) return 'key must be a non-empty string';
    if (allowedModels !== undefined && allowedModels !== null && !(Array.isArray(allowedModels) && allowedModels.every(m => typeof m === 'string'))) {
        return 'allowedModels must be a list of strings';
    }
    if (metadata !== undefined && (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata))) return 'metadata must be an object';
    return value as LlmKey;
}
