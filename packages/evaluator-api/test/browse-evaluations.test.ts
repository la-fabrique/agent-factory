import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BrowseEvaluations, EvaluateAgent, type Factory, RecordExample, type Runner } from '../src/modules/evaluations/index.ts';
import { inMemoryStore } from './in-memory-store.ts';

const LEAVE = { question: 'How many days of leave do I get?', expected: '25 days' };
const RTT = { question: 'How many RTT days do I get?', expected: '10 days' };
const PAUL = 'Bearer paul';
// A token the factory refuses for a while, without saying the agent is gone.
const REFUSED = 'Bearer refused';
const AGENT = { name: 'support-rh', uid: 'uid-1', evaluable: { digest: 'd1', llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] }, tools: [] } };

const factory: Factory = {
    agentOf: async (name, as) => (name === AGENT.name && as === PAUL ? AGENT : { unknown: `l'agent « ${name} » n'existe pas`, gone: false }),
    agentsOf: async as => (as === PAUL ? [{ name: AGENT.name, uid: AGENT.uid }] : []),
    giveResult: async () => true
};

// Each run answers with the next text: the judge passes an example whose expected text the answer says.
function runnerAnswering(answers: string[]): Runner {
    return {
        run: async ({ examples }) => {
            const answer = answers.shift() ?? '';
            const results = examples.map(({ id, expected }) =>
                answer.includes(expected) ? { id, passed: true } : { id, passed: false, reason: `no "${expected}"` }
            );
            return { ok: true as const, results, report: '{}' };
        }
    };
}

async function evaluatedTwice() {
    const store = inMemoryStore();
    const evaluate = new EvaluateAgent({ factory, store, runner: runnerAnswering(['25 days', '25 days and 10 days']) });
    const record = new RecordExample({ factory, store });
    await record.execute({ agent: 'support-rh', ...LEAVE, as: PAUL });
    await record.execute({ agent: 'support-rh', ...RTT, as: PAUL });
    await evaluate.execute({ agent: 'support-rh', as: PAUL });
    await evaluate.execute({ agent: 'support-rh', as: PAUL });
    return { store, browse: new BrowseEvaluations({ factory, store }) };
}

describe('browsing the evaluations of an agent', () => {
    it('lists the evaluations, the latest first, with how many examples pass', async () => {
        const { browse } = await evaluatedTwice();
        const reading = await browse.evaluationsOf('support-rh', PAUL);
        assert.ok(reading.status === 'read');
        assert.deepEqual(
            reading.value.map(({ passed, total }) => ({ passed, total })),
            [
                { passed: 2, total: 2 },
                { passed: 1, total: 2 }
            ]
        );
    });

    it('shows each example of an evaluation, whether it passes, and why it fails', async () => {
        const { browse } = await evaluatedTwice();
        const list = await browse.evaluationsOf('support-rh', PAUL);
        assert.ok(list.status === 'read');
        const first = await browse.evaluationOf('support-rh', list.value[1]?.id ?? '', PAUL);
        assert.ok(first.status === 'read');
        assert.deepEqual(
            first.value.examples.map(({ question, passed, reason }) => ({ question, passed, reason })),
            [
                { question: LEAVE.question, passed: true, reason: undefined },
                { question: RTT.question, passed: false, reason: 'no "10 days"' }
            ]
        );
    });

    it('follows one example across the evaluations', async () => {
        const { browse } = await evaluatedTwice();
        const reading = await browse.exampleOf('support-rh', RTT.question, PAUL);
        assert.ok(reading.status === 'read');
        assert.deepEqual(
            reading.value.outcomes.map(({ passed }) => passed),
            [true, false]
        );
    });

    it('lists the agents of the person, each with its last result', async () => {
        const { browse } = await evaluatedTwice();
        assert.deepEqual(await browse.agents(PAUL), [{ name: 'support-rh', evaluations: 2, last: { passed: 2, total: 2 } }]);
    });

    it('keeps the evaluations when the factory refuses the agent without saying it is gone', async () => {
        const { browse } = await evaluatedTwice();
        assert.equal((await browse.evaluationsOf('support-rh', REFUSED)).status, 'unknown');
        const reading = await browse.evaluationsOf('support-rh', PAUL);
        assert.ok(reading.status === 'read' && reading.value.length === 2);
    });
});
