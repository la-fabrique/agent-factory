import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exampleIdOf } from '../src/modules/evaluations/domain/example.ts';
import {
    AgentExamples,
    BrowseEvaluations,
    EvaluateAgent,
    type EvaluationRequest,
    type ExampleResult,
    type Factory,
    type FactoryAgent,
    type FactoryResult,
    RecordExample,
    type Runner
} from '../src/modules/evaluations/index.ts';
import { inMemoryStore } from './in-memory-store.ts';

const LEAVE = { question: 'How many days of leave do I get?', expected: '25 days' };
const RTT = { question: 'How many RTT days do I get?', expected: '10 days' };
const NEEDS = { llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] }, tools: ['leave-balances'] };
const PAUL = 'Bearer paul';

/** The factory as the evaluator sees it: one agent, which Paul may delete and Julie start again under the same name. */
function fakeFactory(agent: FactoryAgent | undefined) {
    const given: { name: string; result: FactoryResult; as: string | undefined }[] = [];
    const asked: (string | undefined)[] = [];
    const factory: Factory & { agent: FactoryAgent | undefined } = {
        agent,
        async agentOf(name, as) {
            asked.push(as);
            return this.agent?.name === name ? this.agent : { unknown: `l'agent « ${name} » n'est pas démarré`, gone: true };
        },
        async agentsOf() {
            return this.agent === undefined ? [] : [{ name: this.agent.name, uid: this.agent.uid }];
        },
        async giveResult(name, result, as) {
            if (this.agent?.name !== name || this.agent.uid !== result.uid) return false;
            given.push({ name, result, as });
            return true;
        }
    };
    return { factory, given, asked };
}

// The judge of this runner passes the examples whose expected text is in the agent's single answer.
function runnerAnswering(answer: string): Runner & { requests: EvaluationRequest[] } {
    const requests: EvaluationRequest[] = [];
    return {
        requests,
        async run(request) {
            requests.push(request);
            const results: ExampleResult[] = request.examples.map(({ id, expected }) =>
                answer.includes(expected) ? { id, passed: true } : { id, passed: false, reason: `The answer does not say "${expected}"` }
            );
            return { ok: true as const, results, report: '{}' };
        }
    };
}

function evaluator(options: { agent?: FactoryAgent | null; answer?: string; runner?: Runner } = {}) {
    const agent = options.agent === null ? undefined : (options.agent ?? { name: 'support-rh', uid: 'uid-1', evaluable: { digest: 'd1', ...NEEDS } });
    const { factory, given, asked } = fakeFactory(agent);
    const store = inMemoryStore();
    const runner = runnerAnswering(options.answer ?? 'You get 25 days of leave and no RTT days');
    return {
        factory,
        given,
        asked,
        store,
        runner,
        record: (example: { question: string; expected: string }) =>
            new RecordExample({ factory, store }).execute({ agent: 'support-rh', ...example, as: PAUL }),
        evaluate: () => new EvaluateAgent({ factory, store, runner: options.runner ?? runner }).execute({ agent: 'support-rh', as: PAUL }),
        read: () => new AgentExamples({ factory, store }).of('support-rh', PAUL),
        browse: new BrowseEvaluations({ factory, store })
    };
}

describe('examples of an agent', () => {
    it('records an example and shows it before any evaluation', async () => {
        const { record, read } = evaluator();
        assert.deepEqual(await record(RTT), { status: 'recorded', agent: 'support-rh', question: RTT.question });
        assert.deepEqual(await read(), { status: 'known', agent: 'support-rh', examples: [RTT], evaluated: false, outOfDate: false, passed: 0, total: 0 });
    });

    it('replaces the example of the same question', async () => {
        const { record, read } = evaluator();
        await record(RTT);
        await record({ question: RTT.question, expected: '12 days' });
        const reading = await read();
        assert.ok(reading.status === 'known');
        assert.deepEqual(reading.examples, [{ question: RTT.question, expected: '12 days' }]);
    });

    it('refuses an example for an agent the factory does not know', async () => {
        const { record } = evaluator({ agent: null });
        const result = await record(RTT);
        assert.ok(result.status === 'refused' && result.reason.includes("n'est pas démarré"), JSON.stringify(result));
    });

    it('relays the token of the person who asks to the factory', async () => {
        const { record, asked } = evaluator();
        await record(RTT);
        assert.deepEqual(asked, [PAUL]);
    });

    it('tells apart two long questions that start alike', () => {
        const start = 'How many days of leave do I get when I have worked for the company for more than ';
        assert.notEqual(exampleIdOf(`${start}five years?`), exampleIdOf(`${start}ten years?`));
    });
});

describe('examples kept under the agent uid', () => {
    it('never shows the examples of a deleted agent to a new agent under the same name', async () => {
        const { factory, record, read } = evaluator();
        await record(RTT);
        factory.agent = { name: 'support-rh', uid: 'uid-2', evaluable: { digest: 'd9', ...NEEDS } };
        const reading = await read();
        assert.ok(reading.status === 'known');
        assert.deepEqual(reading.examples, []);
    });

    it('forgets the examples of an agent the factory no longer knows', async () => {
        const { factory, store, record, read } = evaluator();
        await record(RTT);
        factory.agent = undefined;
        assert.equal((await read()).status, 'unknown');
        assert.deepEqual(await store.examples('uid-1'), new Map());
    });
});

describe('evaluating an agent', () => {
    it('runs nothing when the factory refuses to give the agent', async () => {
        const refusal = "the agent uses a tool its creator's team no longer has";
        const { record, evaluate, runner } = evaluator({ agent: { name: 'support-rh', uid: 'uid-1', refusal } });
        await record(LEAVE);
        assert.deepEqual(await evaluate(), { status: 'refused', reason: refusal });
        assert.equal(runner.requests.length, 0);
    });

    it('tells which example passes and why the other fails', async () => {
        const { record, evaluate, read } = evaluator();
        await record(LEAVE);
        await record(RTT);
        const run = await evaluate();
        const reading = await read();
        assert.ok(reading.status === 'known');
        assert.deepEqual(run, { status: 'evaluated', agent: 'support-rh', passed: 1, total: 2, outOfDate: false, examples: reading.examples });
        assert.match(reading.examples[1]?.result?.reason ?? '', /10 days/);
    });

    it('asks the runner to evaluate the definition the factory gave, with the LLM and the company tools it needs', async () => {
        const { record, evaluate, runner } = evaluator();
        await record(LEAVE);
        await evaluate();
        assert.deepEqual(runner.requests, [{ name: 'support-rh', digest: 'd1', ...NEEDS, examples: [{ id: exampleIdOf(LEAVE.question), ...LEAVE }] }]);
    });

    it('gives the factory each example and its result, for the definition evaluated', async () => {
        const { record, evaluate, given } = evaluator();
        await record(RTT);
        await evaluate();
        assert.deepEqual(given, [
            {
                name: 'support-rh',
                as: PAUL,
                result: {
                    uid: 'uid-1',
                    definitionDigest: 'd1',
                    outOfDate: false,
                    examples: [{ ...RTT, passed: false, reason: 'The answer does not say "10 days"' }]
                }
            }
        ]);
    });

    it('refuses to evaluate an agent without examples', async () => {
        const { evaluate, runner } = evaluator();
        const result = await evaluate();
        assert.ok(result.status === 'refused' && result.reason.includes('aucun exemple'), JSON.stringify(result));
        assert.equal(runner.requests.length, 0);
    });

    it('counts an example the run gave no result for as failed', async () => {
        const { record, evaluate } = evaluator({ runner: { run: async () => ({ ok: true, results: [], report: '{}' }) } });
        await record(RTT);
        const run = await evaluate();
        assert.ok(run.status === 'evaluated' && run.passed === 0 && run.total === 1, JSON.stringify(run));
    });
});

describe('a changed example', () => {
    it('gives the factory the last result again, out of date', async () => {
        const { record, evaluate, given } = evaluator({ answer: 'You get 10 days of RTT' });
        await record(RTT);
        await evaluate();
        await record({ question: RTT.question, expected: '12 days' });
        assert.deepEqual(
            given.map(({ result }) => result.outOfDate),
            [false, true]
        );
    });

    it('gives the factory nothing before a first evaluation', async () => {
        const { record, given } = evaluator();
        await record(RTT);
        assert.deepEqual(given, []);
    });
});
