// The proxy accepts a call only with a key the LLM key registry declares for the requested model, or with the fixed
// keys the deployment gives to the agents that are not published (the assistant, the agents under evaluation). The registry keeps only the
// SHA-256 of each key, never the key itself.
import { createHash } from 'node:crypto';

type DeclaredKey = { keyHash?: unknown; allowedModels?: unknown };

export type KeyVerdict = 'accepted' | 'unknown-key' | 'model-not-allowed';

export async function checkApiKey(key: string | undefined, model: unknown, registryUrl: URL, fixedKeys: string[]): Promise<KeyVerdict> {
    if (key === undefined || key === '') return 'unknown-key';
    if (fixedKeys.includes(key)) return 'accepted';
    const response = await fetch(new URL('/api/config/resources/llm.apiKey', registryUrl));
    if (!response.ok) throw new Error(`LLM key registry: HTTP ${response.status}`);
    const { resources } = (await response.json()) as { resources?: { value?: DeclaredKey }[] };
    const keyHash = `sha256:${createHash('sha256').update(key).digest('hex')}`;
    const declared = (resources ?? []).find(resource => resource.value?.keyHash === keyHash)?.value;
    if (declared === undefined) return 'unknown-key';
    // Omitted or null, the key may call any model.
    const { allowedModels } = declared;
    if (Array.isArray(allowedModels) && !allowedModels.includes(model)) return 'model-not-allowed';
    return 'accepted';
}
