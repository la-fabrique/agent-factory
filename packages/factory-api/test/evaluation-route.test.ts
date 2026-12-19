import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import { createEvaluationHandler, type EvaluationUseCases } from '../src/api/rest/index.ts';
import { AgentEvaluations, GiveAgentToEvaluate, TakeEvaluationResult } from '../src/modules/evaluations/index.ts';
import { AgentWorkspaces, StartAgent } from '../src/modules/workspaces/index.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

async function useCases(evaluatorAttached: boolean): Promise<EvaluationUseCases> {
    const storage = inMemoryStorage();
    await new StartAgent(storage).execute('support-rh');
    const workspaces = new AgentWorkspaces(storage);
    const evaluator = {
        giveAgentToEvaluate: new GiveAgentToEvaluate({
            store: workspaces,
            profiles: { needsOf: async () => ({ llm: { provider: 'anthropic', models: [] }, tools: [] }) }
        }),
        takeEvaluationResult: new TakeEvaluationResult(workspaces)
    };
    return { evaluations: new AgentEvaluations(workspaces, evaluatorAttached), ...(evaluatorAttached && { evaluator }) };
}

// The route as the factory's web app and an evaluator call it.
async function call(cases: EvaluationUseCases, method: string, path: string, sent = '{}'): Promise<{ status: number; body: Record<string, unknown> }> {
    const handler = createEvaluationHandler(cases);
    const server = createServer((request, response) => void handler(request, response));
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
        const { port } = server.address() as AddressInfo;
        const response = await fetch(`http://127.0.0.1:${port}${path}`, { method, ...(method === 'PUT' && { body: sent }) });
        return { status: response.status, body: (await response.json()) as Record<string, unknown> };
    } finally {
        server.close();
    }
}

describe('the evaluation routes of a factory without an evaluator', () => {
    for (const [method, path] of [
        ['GET', '/api/agents/support-rh/evaluation'],
        ['GET', '/api/agents/support-rh/to-evaluate'],
        ['PUT', '/api/agents/support-rh/evaluation']
    ] as const) {
        it(`answer ${method} ${path} as not found, without saying the agent is gone`, async () => {
            const { status, body } = await call(await useCases(false), method, path);
            assert.equal(status, 404);
            assert.equal(body.unknown, undefined);
        });
    }
});

describe('the evaluation route of a factory with an evaluator', () => {
    it('shows the last result of an agent', async () => {
        const { status, body } = await call(await useCases(true), 'GET', '/api/agents/support-rh/evaluation');
        assert.equal(status, 200);
        assert.equal(body.evaluated, false);
    });

    it('takes a result of many examples, and says when one is too large', async () => {
        const result = (reasonLength: number) =>
            JSON.stringify({
                uid: 'unknown',
                definitionDigest: 'd',
                examples: [{ question: 'q', expected: 'e', passed: false, reason: 'r'.repeat(reasonLength) }]
            });
        // Read whole, then refused for its uid alone.
        assert.equal((await call(await useCases(true), 'PUT', '/api/agents/support-rh/evaluation', result(200 * 1024))).status, 404);
        const { status, body } = await call(await useCases(true), 'PUT', '/api/agents/support-rh/evaluation', result(2 * 1024 * 1024));
        assert.equal(status, 413);
        assert.equal(typeof body.error, 'string');
    });
});
