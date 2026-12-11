const registryUrl = process.env.LLM_KEY_REGISTRY_URL ?? 'http://localhost:15002';

export async function selectLlmKeyRegistryScenario(name: string): Promise<void> {
    const response = await fetch(`${registryUrl}/scenario`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
    if (response.status !== 200) throw new Error(`LLM key registry mock: HTTP ${response.status} ${await response.text()}`);
}

/** The keys the LLM accepts for the agent: their ids and hashes, never the keys themselves. */
export async function llmKeysOf(agent: string): Promise<{ id: string; keyHash: string }[]> {
    const response = await fetch(`${registryUrl}/api/config/resources/llm.apiKey`);
    if (response.status !== 200) throw new Error(`LLM key registry: HTTP ${response.status} ${await response.text()}`);
    const { resources } = (await response.json()) as { resources: { id: string; value: { keyHash?: string; metadata?: Record<string, unknown> } }[] };
    return resources.flatMap(({ id, value }) => (value.metadata?.agent === agent && value.keyHash !== undefined ? [{ id, keyHash: value.keyHash }] : []));
}
