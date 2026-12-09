const devLlmProxyUrl = process.env.DEV_LLM_PROXY_URL ?? 'http://localhost:8082';

export const isRealLlm = process.env.LLM === 'real';

// Replies the real LLM would give on its own: with it, there is nothing to select.
export async function expectReplies(scenario: string): Promise<void> {
    if (!isRealLlm) await selectMockScenario(scenario);
}

// Replies forced on the LLM: the real one cannot be scripted, so Cucumber skips the scenario.
export async function imposeReplies(scenario: string): Promise<'skipped' | undefined> {
    if (isRealLlm) return 'skipped';
    await selectMockScenario(scenario);
    return undefined;
}

async function selectMockScenario(name: string): Promise<void> {
    const response = await fetch(`${devLlmProxyUrl}/scenario`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name })
    });
    if (response.status !== 200) throw new Error(`LLM mock: HTTP ${response.status} ${await response.text()}`);
}
