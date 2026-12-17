import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { FactoryAgents } from '../src/modules/evaluations/adapters/factory-agents.ts';

describe('the factory, as the evaluator reads an agent from it', () => {
    let factory: Server;
    let url: URL;
    const replies = new Map<string, { status: number; body: object | '' }>();

    before(async () => {
        factory = createServer((request, response) => {
            const reply = replies.get(request.url ?? '') ?? { status: 404, body: '' };
            response.writeHead(reply.status, { 'content-type': 'application/json' }).end(reply.body === '' ? '' : JSON.stringify(reply.body));
        });
        await new Promise<void>(resolve => factory.listen(0, '127.0.0.1', resolve));
        url = new URL(`http://127.0.0.1:${(factory.address() as AddressInfo).port}/`);
    });
    after(() => factory.close());

    it('tells an agent the factory says it does not know', async () => {
        replies.set('/api/agents/support-rh/to-evaluate', { status: 404, body: { error: "l'agent « support-rh » n'existe pas", unknown: true } });
        assert.deepEqual(await new FactoryAgents(url).agentOf('support-rh', 'Bearer paul'), { unknown: "l'agent « support-rh » n'existe pas", gone: true });
    });

    it('fails, without saying the agent is unknown, on a 404 that is not the factory’s word', async () => {
        await assert.rejects(new FactoryAgents(url).agentOf('conges', 'Bearer paul'));
    });

    it('gives the agent to evaluate with its uid', async () => {
        const llm = { provider: 'anthropic', models: ['claude-haiku-5-5'] };
        replies.set('/api/agents/conges/to-evaluate', { status: 200, body: { name: 'conges', uid: 'u1', digest: 'd1', llm, tools: ['leave-balances'] } });
        assert.deepEqual(await new FactoryAgents(url).agentOf('conges', 'Bearer paul'), {
            name: 'conges',
            uid: 'u1',
            evaluable: { digest: 'd1', llm, tools: ['leave-balances'] }
        });
    });
});
