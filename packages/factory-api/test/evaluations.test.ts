import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { exampleIdOf } from '../src/modules/evaluations/domain/example.ts';
import {
    AgentEvaluations,
    type AgentProfiles,
    EvaluateAgent,
    type EvaluationRequest,
    type Evaluator,
    type ExampleResult,
    RecordExample
} from '../src/modules/evaluations/index.ts';
import { AgentWorkspaces, StartAgent } from '../src/modules/workspaces/index.ts';
import { digestOf } from '../src/shared/digest.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

const LEAVE = { question: 'How many days of leave do I get?', expected: '25 days' };
const RTT = { question: 'How many RTT days do I get?', expected: '10 days' };

const NEEDS = { llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] }, tools: ['leave-balances'] };
const profiles = { needsOf: async () => NEEDS };

// The judge of this evaluator passes the examples whose expected text is in the agent's single answer.
function evaluatorAnswering(answer: string): Evaluator & { requests: EvaluationRequest[] } {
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

async function factory(options: { answer?: string; started?: boolean; definition?: string; profiles?: AgentProfiles } = {}) {
    const storage = inMemoryStorage();
    const workspaces = new AgentWorkspaces(storage);
    if (options.started ?? true) await new StartAgent(storage).execute('support-rh');
    if (options.definition !== undefined) await workspaces.saveDefinition('support-rh', options.definition);
    const evaluator = evaluatorAnswering(options.answer ?? 'You get 25 days of leave and no RTT days');
    return {
        workspaces,
        evaluator,
        record: new RecordExample(workspaces),
        evaluate: new EvaluateAgent({ store: workspaces, evaluator, profiles: options.profiles ?? profiles }),
        evaluations: new AgentEvaluations(workspaces)
    };
}

describe('examples of an agent', () => {
    it('records an example and shows it before any evaluation', async () => {
        const { record, evaluations } = await factory();
        assert.deepEqual(await record.execute({ agent: 'support-rh', ...RTT }), { status: 'recorded', agent: 'support-rh', question: RTT.question });
        assert.deepEqual(await evaluations.viewOf('support-rh'), { examples: [RTT], evaluated: false, outOfDate: false, passed: 0, total: 0 });
    });

    it('replaces the example of the same question', async () => {
        const { record, evaluations } = await factory();
        await record.execute({ agent: 'support-rh', ...RTT });
        await record.execute({ agent: 'support-rh', question: RTT.question, expected: '12 days' });
        assert.deepEqual((await evaluations.viewOf('support-rh')).examples, [{ question: RTT.question, expected: '12 days' }]);
    });

    it('refuses an example for an agent the assistant did not start', async () => {
        const { record } = await factory({ started: false });
        const result = await record.execute({ agent: 'support-rh', ...RTT });
        assert.ok(result.status === 'refused' && result.reason.includes("n'est pas démarré"), JSON.stringify(result));
    });

    it('tells apart two long questions that start alike', () => {
        const start = 'How many days of leave do I get when I have worked for the company for more than ';
        assert.notEqual(exampleIdOf(`${start}five years?`), exampleIdOf(`${start}ten years?`));
    });
});

describe('evaluating an agent', () => {
    it('runs nothing when the teams of the creator cannot use a tool of the agent', async () => {
        const withdrawn = "the agent uses a tool its creator's team no longer has";
        const { record, evaluate, evaluator } = await factory({
            definition: 'v1',
            profiles: { needsOf: async (_name, _definition, teams) => (teams.includes('human-resources') ? NEEDS : withdrawn) }
        });
        await record.execute({ agent: 'support-rh', ...LEAVE });
        assert.deepEqual(await evaluate.execute({ agent: 'support-rh', creatorTeams: ['finance'] }), { status: 'refused', reason: withdrawn });
        assert.equal(evaluator.requests.length, 0);
    });

    it('shows which example passes and why the other fails', async () => {
        const { record, evaluate, evaluations } = await factory({ definition: 'v1' });
        await record.execute({ agent: 'support-rh', ...LEAVE });
        await record.execute({ agent: 'support-rh', ...RTT });
        const run = await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        const view = await evaluations.viewOf('support-rh');
        assert.deepEqual(run, { status: 'evaluated', agent: 'support-rh', passed: 1, total: 2, outOfDate: false, examples: view.examples });
        assert.deepEqual(
            view.examples.map(example => [example.question, example.result?.passed]),
            [
                [LEAVE.question, true],
                [RTT.question, false]
            ]
        );
        assert.match(view.examples[1]?.result?.reason ?? '', /10 days/);
    });

    it('gives a result for a case the factory cannot read, named by its id', async () => {
        const { workspaces, record, evaluate } = await factory({ definition: 'v1' });
        await record.execute({ agent: 'support-rh', ...LEAVE });
        await workspaces.writeExample('support-rh', 'written-by-hand', JSON.stringify({ evals: { relevance: ['Mentions "RTT"'] } }));
        const run = await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.ok(run.status === 'evaluated', JSON.stringify(run));
        assert.equal(run.examples.length, run.total);
        assert.deepEqual(
            run.examples.map(example => example.question),
            [LEAVE.question, 'written-by-hand']
        );
    });

    it('asks to evaluate the definition the workspace holds, with the LLM and the company tools it needs', async () => {
        const { record, evaluate, evaluator } = await factory({ definition: 'v1' });
        await record.execute({ agent: 'support-rh', ...LEAVE });
        await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.deepEqual(evaluator.requests, [
            { name: 'support-rh', digest: digestOf('v1'), ...NEEDS, examples: [{ id: exampleIdOf(LEAVE.question), ...LEAVE }] }
        ]);
    });

    it('refuses to evaluate an agent whose definition does not say what it needs', async () => {
        const { workspaces, record, evaluator } = await factory({ definition: 'v1' });
        await record.execute({ agent: 'support-rh', ...LEAVE });
        const evaluate = new EvaluateAgent({ store: workspaces, evaluator, profiles: { needsOf: async () => 'la définition ne nomme aucun modèle' } });
        assert.deepEqual(await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] }), {
            status: 'refused',
            reason: 'la définition ne nomme aucun modèle'
        });
        assert.equal(evaluator.requests.length, 0);
    });

    it('refuses to evaluate an agent without examples', async () => {
        const { evaluate, evaluator } = await factory({ definition: 'v1' });
        const result = await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.ok(result.status === 'refused' && result.reason.includes('aucun exemple'), JSON.stringify(result));
        assert.equal(evaluator.requests.length, 0);
    });

    it('refuses to evaluate an agent without a definition', async () => {
        const { record, evaluate } = await factory();
        await record.execute({ agent: 'support-rh', ...RTT });
        const result = await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.ok(result.status === 'refused' && result.reason.includes('pas de définition'), JSON.stringify(result));
    });

    it('counts an example the run gave no result for as failed', async () => {
        const { workspaces, record, evaluations } = await factory({ definition: 'v1' });
        await record.execute({ agent: 'support-rh', ...RTT });
        const evaluate = new EvaluateAgent({ store: workspaces, evaluator: { run: async () => ({ ok: true, results: [], report: '{}' }) }, profiles });
        const run = await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.ok(run.status === 'evaluated' && run.passed === 0 && run.total === 1, JSON.stringify(run));
        assert.deepEqual(await evaluations.failingQuestionsOf('support-rh'), [RTT.question]);
    });
});

describe('an out-of-date evaluation', () => {
    it('is out of date once the agent has a new definition, and its failures still count', async () => {
        const { workspaces, record, evaluate, evaluations } = await factory({ definition: 'v1' });
        await record.execute({ agent: 'support-rh', ...RTT });
        await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        await workspaces.saveDefinition('support-rh', 'v2');
        assert.deepEqual(await evaluations.markOf('support-rh'), { passed: 0, total: 1, outOfDate: true });
        assert.deepEqual(await evaluations.failingQuestionsOf('support-rh'), [RTT.question]);
    });

    it('is out of date once an example changes', async () => {
        const { record, evaluate, evaluations } = await factory({ definition: 'v1', answer: 'You get 10 days of RTT' });
        await record.execute({ agent: 'support-rh', ...RTT });
        await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.equal((await evaluations.markOf('support-rh'))?.outOfDate, false);
        await record.execute({ agent: 'support-rh', question: RTT.question, expected: '12 days' });
        assert.deepEqual(await evaluations.markOf('support-rh'), { passed: 1, total: 1, outOfDate: true });
        assert.deepEqual(await evaluations.failingQuestionsOf('support-rh'), []);
    });

    it('is forgotten with the agent', async () => {
        const { workspaces, record, evaluate, evaluations } = await factory({ definition: 'v1' });
        await record.execute({ agent: 'support-rh', ...RTT });
        await evaluate.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        await workspaces.delete('support-rh');
        assert.equal(await evaluations.markOf('support-rh'), undefined);
        assert.deepEqual((await evaluations.viewOf('support-rh')).examples, []);
    });
});
