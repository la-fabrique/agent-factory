import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAgentsHandler } from '../src/api/rest/index.ts';
import { callRoute } from './call-route.ts';

type AgentsUseCases = Parameters<typeof createAgentsHandler>[0];

// The use cases have their own tests: here, only what the routes make of their answers.
const answering = (execute: (name: string) => Promise<unknown>) =>
    callRouteOf({ listAgents: { execute }, listToDo: { execute }, declareAgentReady: { execute }, deleteAgent: { execute } } as unknown as AgentsUseCases);
const callRouteOf = (useCases: AgentsUseCases) => (method: string, path: string) => callRoute([createAgentsHandler(useCases, {})], path, { method });

describe('the routes that act on an agent', () => {
    for (const [method, path, status] of [
        ['POST', '/api/agents/cong%C3%A9s/ready', 'ready'],
        ['DELETE', '/api/agents/cong%C3%A9s', 'deleted']
    ] as const) {
        it(`${method} ${path} acts on the agent named, and answers 409 when it is refused`, async () => {
            assert.deepEqual(await answering(async name => ({ status, name }))(method, path), { status: 200, body: { status, name: 'congés' } });
            assert.equal((await answering(async () => ({ status: 'refused', reason: 'no' }))(method, path)).status, 409);
        });
    }

    it('answers 503 with the reason when what they read is unreachable', async () => {
        const call = answering(() => Promise.reject(new Error('registry unreachable')));
        for (const [method, path] of [
            ['GET', '/api/agents'],
            ['GET', '/api/to-do'],
            ['DELETE', '/api/agents/conges']
        ] as const)
            assert.deepEqual(await call(method, path), { status: 503, body: { error: 'registry unreachable' } }, path);
    });

    it('leave any other request to the next handler', async () => {
        const call = answering(async () => []);
        for (const [method, path] of [
            ['POST', '/api/agents'],
            ['POST', '/api/to-do'],
            ['GET', '/api/agents/conges'],
            ['GET', '/api/agents/conges/ready'],
            ['POST', '/api/agents/conges/ready/now'],
            ['POST', '/other/api/agents/conges/ready'],
            ['DELETE', '/api/agents/conges/files'],
            ['DELETE', '/other/api/agents/conges']
        ] as const)
            assert.deepEqual(await call(method, path), { status: 404, body: {} }, `${method} ${path}`);
    });
});
