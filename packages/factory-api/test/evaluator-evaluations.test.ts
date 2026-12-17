import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { EvaluatorEvaluations } from '../src/modules/evaluations/adapters/evaluator-evaluations.ts';

type Received = { method?: string; url?: string; authorization?: string; body: unknown };

describe('the evaluator runner, as the factory asks it', () => {
    let evaluator: Server;
    let url: URL;
    const received: Received[] = [];
    let polls = 0;
    let outcome: object = { state: 'done', results: [{ id: 'balance', passed: true }] };

    before(async () => {
        evaluator = createServer(async (request, response) => {
            const chunks: Buffer[] = [];
            for await (const chunk of request) chunks.push(chunk as Buffer);
            const text = Buffer.concat(chunks).toString('utf8');
            received.push({
                method: request.method,
                url: request.url,
                authorization: request.headers.authorization,
                body: text === '' ? undefined : JSON.parse(text)
            });
            const reply = (status: number, body: object) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
            if (request.method === 'POST' && (JSON.parse(text) as { agent: { name: string } }).agent.name === 'unknown')
                return reply(422, { title: 'no such workspace' });
            if (request.method === 'POST') return reply(202, { id: 'e1', state: 'running' });
            polls += 1;
            reply(200, polls < 2 ? { id: 'e1', state: 'running' } : { id: 'e1', ...outcome });
        });
        await new Promise<void>(resolve => evaluator.listen(0, '127.0.0.1', resolve));
        url = new URL(`http://127.0.0.1:${(evaluator.address() as AddressInfo).port}/`);
    });
    after(() => evaluator.close());

    const evaluations = () =>
        new EvaluatorEvaluations({ evaluator: { url, token: async () => 'factory-token' }, image: 'produced-agent@sha256:1', timeoutMs: 5000, pollMs: 1 });
    const request = (name = 'conges') => ({
        name,
        digest: 'abc',
        llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] },
        tools: ['leave-balances'],
        examples: [{ id: 'balance', question: 'How many days of leave do I have left?', expected: 'in days' }]
    });

    it('sends the agent by names and references, then reads each result once it is done', async () => {
        received.length = 0;
        polls = 0;
        assert.deepEqual(await evaluations().run(request()), {
            ok: true,
            results: [{ id: 'balance', passed: true }],
            report: JSON.stringify({ id: 'e1', state: 'done', results: [{ id: 'balance', passed: true }] })
        });
        assert.deepEqual(received[0], {
            method: 'POST',
            url: '/evaluations',
            authorization: 'Bearer factory-token',
            body: {
                agent: {
                    name: 'conges',
                    engine: { image: 'produced-agent@sha256:1' },
                    package: { reference: 'conges', digest: 'abc' },
                    llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] },
                    tools: ['leave-balances']
                },
                examples: request().examples
            }
        });
        assert.equal(received.at(-1)?.url, '/evaluations/e1');
    });

    it('gives the reason of an evaluation that failed', async () => {
        polls = 0;
        outcome = { state: 'failed', reason: 'the vault is unreachable' };
        const run = await evaluations().run(request());
        assert.ok(!run.ok && run.reason.includes('the vault is unreachable'), JSON.stringify(run));
        outcome = { state: 'done', results: [] };
    });

    it('gives the reason the evaluator refused the request for', async () => {
        const run = await evaluations().run(request('unknown'));
        assert.ok(!run.ok && run.reason.includes('no such workspace'), JSON.stringify(run));
    });

    it('fails when the evaluator cannot be reached', async () => {
        const run = await new EvaluatorEvaluations({
            evaluator: { url: new URL('http://127.0.0.1:1/'), token: async () => 't' },
            image: 'i',
            timeoutMs: 10
        }).run(request());
        assert.ok(!run.ok && run.reason.includes('injoignable'));
    });
});
