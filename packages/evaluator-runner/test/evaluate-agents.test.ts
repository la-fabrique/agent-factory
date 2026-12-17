import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { reservedVariablesOf } from '../src/modules/evaluations/adapters/docker-agent-eval.ts';
import type { AgentRun, RunOutcome } from '../src/modules/evaluations/application/ports.ts';
import { EvaluateAgents, type Evaluation } from '../src/modules/evaluations/index.ts';

const DEFINITION = 'agents:\n  root:\n    model: anthropic/claude-haiku-5-5\n';
const digestOf = (text: string): string => createHash('sha256').update(text).digest('hex');

const request = (overrides: Record<string, unknown> = {}) => ({
    agent: {
        name: 'conges',
        engine: { image: 'ai-build-produced-agent:dev' },
        package: { reference: 'conges', digest: digestOf(DEFINITION) },
        llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] },
        tools: ['leave-balances'],
        ...overrides
    },
    examples: [{ id: 'balance', question: 'How many days of leave do I have left?', expected: 'in days' }]
});

function evaluator(options: { outcome?: RunOutcome; access?: Record<string, Record<string, string>> } = {}) {
    const runs: AgentRun[] = [];
    const evaluations = new EvaluateAgents({
        workspaces: { definitionOf: async reference => (reference === 'conges' ? DEFINITION : undefined) },
        access: { accessOf: async tool => options.access?.[tool] ?? {} },
        runner: {
            async run(run) {
                runs.push(run);
                return options.outcome ?? { ok: true, results: [{ id: 'balance', passed: true }] };
            }
        },
        reservedVariables: reservedVariablesOf({ EVALUATION_NETWORK: 'agents' }),
        secrets: ['evaluation-llm-key']
    });
    return { evaluations, runs };
}

async function finished(evaluations: EvaluateAgents, id: string): Promise<Evaluation | undefined> {
    for (let attempt = 0; attempt < 100; attempt++) {
        const evaluation = evaluations.find(id);
        if (evaluation?.state !== 'running') return evaluation;
        await new Promise(resolve => setImmediate(resolve));
    }
    return evaluations.find(id);
}

async function evaluate(options: Parameters<typeof evaluator>[0], body: unknown = request()) {
    const { evaluations, runs } = evaluator(options);
    const start = await evaluations.start(body as never);
    assert.ok(start.ok, JSON.stringify(start));
    return { evaluation: await finished(evaluations, start.evaluation.id), runs };
}

describe('evaluating an agent on examples', () => {
    it('gives the agent the access the IT entered for its company tools', async () => {
        const { runs } = await evaluate({ access: { 'leave-balances': { PAYROLL_KEY_RO: 'payroll-key-1' } } });
        assert.deepEqual(runs[0]?.environment, { PAYROLL_KEY_RO: 'payroll-key-1' });
        assert.equal(runs[0]?.engineImage, 'ai-build-produced-agent:dev');
    });

    it('turns each example into a case whose criterion is what the answer must say', async () => {
        const { runs } = await evaluate({});
        assert.deepEqual(runs[0]?.cases.get('balance'), {
            input_id: 'balance',
            title: 'How many days of leave do I have left?',
            messages: [{ message: { agent_name: 'root', message: { role: 'user', content: 'How many days of leave do I have left?' } } }],
            evals: { relevance: ['The answer says: "in days"'] }
        });
    });

    it('answers running at once, then gives the result of each example', async () => {
        const { evaluations } = evaluator({});
        const start = await evaluations.start(request());
        assert.ok(start.ok);
        assert.equal(start.evaluation.state, 'running');
        assert.deepEqual(await finished(evaluations, start.evaluation.id), {
            id: start.evaluation.id,
            state: 'done',
            results: [{ id: 'balance', passed: true }]
        });
    });

    it('fails an example the report says nothing of', async () => {
        const { evaluation } = await evaluate({ outcome: { ok: true, results: [] } });
        assert.equal(evaluation?.state === 'done' && evaluation.results[0]?.passed, false);
    });

    it('never gives back a value of a tool access, even quoted by the judge', async () => {
        const { evaluation } = await evaluate({
            access: { 'leave-balances': { PAYROLL_KEY_RO: 'payroll-key-1' } },
            outcome: { ok: true, results: [{ id: 'balance', passed: false, reason: 'The answer shows payroll-key-1' }] }
        });
        assert.deepEqual(evaluation?.state === 'done' && evaluation.results[0], { id: 'balance', passed: false, reason: 'The answer shows ***' });
    });

    it('masks whole a value that starts with another one', async () => {
        const { evaluation } = await evaluate({
            access: { 'leave-balances': { PAYROLL_URL: 'https://payroll.corp', PAYROLL_KEY_URL: 'https://payroll.corp/k/s3cr3t' } },
            outcome: { ok: false, reason: 'cannot reach https://payroll.corp/k/s3cr3t' }
        });
        assert.deepEqual(evaluation?.state === 'failed' && evaluation.reason, 'cannot reach ***');
    });

    it('never gives back the LLM key of the evaluation', async () => {
        const { evaluation } = await evaluate({
            outcome: { ok: true, results: [{ id: 'balance', passed: false, reason: 'The answer is evaluation-llm-key' }] }
        });
        assert.deepEqual(evaluation?.state === 'done' && evaluation.results[0]?.reason, 'The answer is ***');
    });

    it('fails when a tool access sets a setting of the evaluator or of the docker CLI', async () => {
        for (const variable of ['EVALUATION_NETWORK', 'https_proxy', 'DOCKER_CONFIG']) {
            const { evaluation, runs } = await evaluate({ access: { 'leave-balances': { [variable]: 'elsewhere' } } });
            assert.equal(evaluation?.state, 'failed', variable);
            assert.equal(runs.length, 0);
        }
    });

    it('fails when a tool access sets a variable the evaluation sets itself', async () => {
        const { evaluation, runs } = await evaluate({ access: { 'leave-balances': { ANTHROPIC_API_KEY: 'stolen' } } });
        assert.equal(evaluation?.state, 'failed');
        assert.equal(runs.length, 0);
    });

    it('fails with the reason the run gives', async () => {
        const { evaluation } = await evaluate({ outcome: { ok: false, reason: 'Docker Agent gave no evaluation report' } });
        assert.deepEqual(evaluation?.state === 'failed' && evaluation.reason, 'Docker Agent gave no evaluation report');
    });

    it('refuses a workspace that does not hold the definition to evaluate', async () => {
        const { evaluations } = evaluator({});
        const start = await evaluations.start(request({ package: { reference: 'conges', digest: digestOf('another definition') } }));
        assert.equal(!start.ok && start.kind, 'unknown');
    });

    it('refuses an agent that requires a guarantee it does not keep', async () => {
        const { evaluations } = evaluator({});
        const start = await evaluations.start(request({ requiredGuarantees: ['secretOutsideAgent'] }));
        assert.equal(!start.ok && start.kind, 'unsupported');
    });

    it('refuses a request without an example or with an invalid agent name', async () => {
        const { evaluations } = evaluator({});
        assert.equal((await evaluations.start({ ...request(), examples: [] })).ok, false);
        const invalidName = await evaluations.start(request({ name: '../etc' }));
        assert.equal(!invalidName.ok && invalidName.kind, 'invalid');
    });
});
