const registryUrl = process.env.LLM_KEY_REGISTRY_URL ?? 'http://localhost:15002';

export async function selectLlmKeyRegistryScenario(name: string): Promise<void> {
    const response = await fetch(`${registryUrl}/scenario`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
    if (response.status !== 200) throw new Error(`LLM key registry mock: HTTP ${response.status} ${await response.text()}`);
}
