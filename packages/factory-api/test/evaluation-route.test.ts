import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEvaluationHandler, type EvaluationUseCases } from '../src/api/rest/index.ts';
import { AgentEvaluations, GiveAgentToEvaluate, TakeEvaluationResult } from '../src/modules/evaluations/index.ts';
import { AgentWorkspaces, StartAgent } from '../src/modules/workspaces/index.ts';
import { bearerOf, callRoute } from './call-route.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

async function useCases(evaluatorAttached: boolean, definition?: string): Promise<EvaluationUseCases> {
    const storage = inMemoryStorage();
    await new StartAgent(storage).execute('support-rh');
    const workspaces = new AgentWorkspaces(storage);
    if (definition !== undefined) await workspaces.saveDefinition('support-rh', definition);
    const evaluator = {
        giveAgentToEvaluate: new GiveAgentToEvaluate({
            store: workspaces,
            profiles: { needsOf: async (_name, _definition, teams) => ({ llm: { provider: 'anthropic', models: [] }, tools: teams }) }
        }),
        takeEvaluationResult: new TakeEvaluationResult(workspaces)
    };
    return { evaluations: new AgentEvaluations(workspaces, evaluatorAttached), ...(evaluatorAttached && { evaluator }) };
}

const call = (cases: EvaluationUseCases, method: string, path: string, sent = '{}') =>
    callRoute([createEvaluationHandler(cases)], path, { method, ...(method === 'PUT' && { body: sent }) });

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
            assert.equal(typeof body.error, 'string');
        });
    }
});

describe('the evaluation route of a factory with an evaluator', () => {
    it('shows the last result of an agent', async () => {
        const { status, body } = await call(await useCases(true), 'GET', '/api/agents/support-rh/evaluation');
        assert.equal(status, 200);
        assert.equal(body.agent, 'support-rh');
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
        const largest = result(200 * 1024).padEnd(1024 * 1024);
        assert.equal((await call(await useCases(true), 'PUT', '/api/agents/support-rh/evaluation', largest)).status, 404);
        const { status, body } = await call(await useCases(true), 'PUT', '/api/agents/support-rh/evaluation', `${largest} `);
        assert.equal(status, 413);
        assert.equal(typeof body.error, 'string');
    });

    it('gives an evaluator the agent, for the teams of the person who asks', async () => {
        const path = '/api/agents/support-rh/to-evaluate';
        const init = { headers: { authorization: bearerOf({ groups: ['human-resources'] }) } };
        const { status, body } = await callRoute([createEvaluationHandler(await useCases(true, 'v1'))], path, init);
        assert.equal(status, 200);
        const { digest, ...given } = body;
        assert.equal(typeof digest, 'string');
        assert.deepEqual(given, { name: 'support-rh', uid: 'uid-1', llm: { provider: 'anthropic', models: [] }, tools: ['human-resources'] });
    });

    it('says why it gives no agent: 409 without a definition, 404 and unknown when it does not exist', async () => {
        const refused = await call(await useCases(true), 'GET', '/api/agents/support-rh/to-evaluate');
        assert.equal(refused.status, 409);
        assert.deepEqual([refused.body.name, refused.body.uid, typeof refused.body.error], ['support-rh', 'uid-1', 'string']);
        const unknown = await call(await useCases(true), 'GET', '/api/agents/conges/to-evaluate');
        assert.deepEqual([unknown.status, unknown.body.unknown], [404, true]);
    });

    it('answers 204 to a result it takes, and 400 with the reason to one that is not a result', async () => {
        const examples = [{ question: 'q', expected: 'e', passed: true }];
        const taken = JSON.stringify({ uid: 'uid-1', definitionDigest: 'd', examples });
        assert.equal((await call(await useCases(true), 'PUT', '/api/agents/support-rh/evaluation', taken)).status, 204);
        const { status, body } = await call(await useCases(true), 'PUT', '/api/agents/support-rh/evaluation', '{');
        assert.equal(status, 400);
        assert.equal(typeof body.error, 'string');
    });

    it('answers 404 to an unreadable name, and leaves any other request to the next handler', async () => {
        assert.equal((await call(await useCases(true), 'GET', '/api/agents/%zz/evaluation')).body.error, 'introuvable');
        for (const [method, path] of [
            ['POST', '/api/agents/support-rh/evaluation'],
            ['PUT', '/api/agents/support-rh/to-evaluate'],
            ['GET', '/api/agents/support-rh/evaluation/x'],
            ['GET', '/other/api/agents/support-rh/evaluation'],
            ['GET', '/api/agents/support-rh/files']
        ] as const)
            assert.deepEqual(await call(await useCases(true), method, path), { status: 404, body: {} }, `${method} ${path}`);
    });
});
