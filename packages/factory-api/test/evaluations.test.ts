import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AgentEvaluations, type AgentProfiles, GiveAgentToEvaluate, TakeEvaluationResult } from '../src/modules/evaluations/index.ts';
import { AgentWorkspaces, StartAgent } from '../src/modules/workspaces/index.ts';
import { digestOf } from '../src/shared/digest.ts';
import type { Json, JsonObject } from '../src/shared/json.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

const LEAVE = { question: 'How many days of leave do I get?', expected: '25 days' };
const RTT = { question: 'How many RTT days do I get?', expected: '10 days' };
const NEEDS = { llm: { provider: 'anthropic', models: ['claude-haiku-5-5'] }, tools: ['leave-balances'] };
const profiles: AgentProfiles = { needsOf: async () => NEEDS };

async function factory(options: { started?: boolean; definition?: string; profiles?: AgentProfiles; evaluatorAttached?: boolean } = {}) {
    const storage = inMemoryStorage();
    const workspaces = new AgentWorkspaces(storage);
    if (options.started ?? true) await new StartAgent(storage).execute('support-rh');
    if (options.definition !== undefined) await workspaces.saveDefinition('support-rh', options.definition);
    const take = new TakeEvaluationResult(workspaces);
    return {
        storage,
        workspaces,
        give: new GiveAgentToEvaluate({ store: workspaces, profiles: options.profiles ?? profiles }),
        take,
        evaluations: new AgentEvaluations(workspaces, options.evaluatorAttached ?? true),
        // What an evaluator gives once it has run Paul's examples on the definition: the leave one passes, the RTT one fails.
        giveResult: async (definition: string, outOfDate = false) =>
            take.execute('support-rh', {
                uid: (await workspaces.uidOf('support-rh')) ?? '',
                definitionDigest: digestOf(definition),
                outOfDate,
                examples: [
                    { ...LEAVE, passed: true },
                    { ...RTT, passed: false, reason: 'The answer does not say "10 days"' }
                ]
            })
    };
}

describe('giving an evaluator the agent to evaluate', () => {
    it('gives the uid, the digest of the definition and what the agent needs', async () => {
        const { workspaces, give } = await factory({ definition: 'v1' });
        assert.deepEqual(await give.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] }), {
            status: 'evaluable',
            name: 'support-rh',
            uid: await workspaces.uidOf('support-rh'),
            agent: { digest: digestOf('v1'), ...NEEDS }
        });
    });

    it('refuses, with the uid, an agent without a definition', async () => {
        const { give } = await factory();
        const given = await give.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.ok(given.status === 'refused' && given.reason.includes('pas de définition'), JSON.stringify(given));
        assert.deepEqual([given.name, given.uid], ['support-rh', 'uid-1']);
    });

    it('refuses an agent whose tool the teams of the creator cannot use', async () => {
        const withdrawn = "the agent uses a tool its creator's team no longer has";
        const { give } = await factory({
            definition: 'v1',
            profiles: { needsOf: async (_name, _definition, teams) => (teams.includes('human-resources') ? NEEDS : withdrawn) }
        });
        const given = await give.execute({ agent: 'support-rh', creatorTeams: ['finance'] });
        assert.deepEqual(given, { status: 'refused', name: 'support-rh', uid: 'uid-1', reason: withdrawn });
    });

    it('does not know an agent the assistant never started', async () => {
        const { give } = await factory({ started: false });
        const given = await give.execute({ agent: 'support-rh', creatorTeams: ['human-resources'] });
        assert.ok(given.status === 'unknown' && given.reason.includes("n'est pas démarré"), JSON.stringify(given));
    });
});

describe('the result an evaluator gives', () => {
    it('shows which example passes and why the other fails', async () => {
        const { giveResult, evaluations } = await factory({ definition: 'v1' });
        assert.deepEqual(await giveResult('v1'), { status: 'taken' });
        assert.deepEqual(await evaluations.viewOf('support-rh'), {
            examples: [
                { ...LEAVE, result: { passed: true } },
                { ...RTT, result: { passed: false, reason: 'The answer does not say "10 days"' } }
            ],
            evaluated: true,
            outOfDate: false,
            passed: 1,
            total: 2
        });
        assert.deepEqual(await evaluations.failingQuestionsOf('support-rh'), [RTT.question]);
    });

    it('refuses the result of another agent that had the same name', async () => {
        const { take, evaluations } = await factory({ definition: 'v1' });
        const taken = await take.execute('support-rh', {
            uid: 'uid-of-a-deleted-agent',
            definitionDigest: digestOf('v1'),
            examples: [{ ...LEAVE, passed: false }]
        });
        assert.equal(taken.status, 'unknown');
        assert.equal(await evaluations.markOf('support-rh'), undefined);
    });

    it('refuses a result without the uid of the agent evaluated', async () => {
        const { take } = await factory({ definition: 'v1' });
        assert.equal((await take.execute('support-rh', { definitionDigest: digestOf('v1'), examples: [{ ...LEAVE, passed: true }] })).status, 'invalid');
    });

    it('refuses what is not a result', async () => {
        const { take } = await factory({ definition: 'v1' });
        const result = { uid: 'uid-1', definitionDigest: 'd', examples: [{ ...LEAVE, passed: true }] };
        assert.equal((await take.execute('support-rh', result)).status, 'taken');
        const examples: Json[] = [null, { ...LEAVE }, { passed: true, question: 'q' }, { passed: true, expected: 'e' }];
        const faulty: JsonObject[] = [{ uid: '' }, { definitionDigest: '' }, { definitionDigest: 3 }, { outOfDate: 'no' }, { examples: 'none' }];
        const bodies: (Json | undefined)[] = [undefined, 'text', ...faulty.map(fault => ({ ...result, ...fault }))];
        for (const example of examples) bodies.push({ ...result, examples: [...result.examples, example] });
        for (const body of bodies) assert.equal((await take.execute('support-rh', body)).status, 'invalid', JSON.stringify(body));
    });

    it('is up to date unless the evaluator says otherwise, and has a reason only when one is given', async () => {
        const { take, evaluations } = await factory({ definition: 'v1' });
        await take.execute('support-rh', { uid: 'uid-1', definitionDigest: digestOf('v1'), examples: [{ ...LEAVE, passed: false, reason: 3 }] });
        const { outOfDate, examples } = await evaluations.viewOf('support-rh');
        assert.deepEqual({ outOfDate, examples }, { outOfDate: false, examples: [{ ...LEAVE, result: { passed: false } }] });
    });

    it('shows nothing of a kept result that cannot be read', async () => {
        const { workspaces, evaluations } = await factory({ definition: 'v1' });
        for (const kept of ['not json', '{}']) {
            await workspaces.writeEvaluation('support-rh', kept);
            assert.equal(await evaluations.markOf('support-rh'), undefined, kept);
        }
    });

    it('shows nothing of a result while the uid of the agent cannot be read', async () => {
        const { storage, giveResult, evaluations } = await factory({ definition: 'v1' });
        await giveResult('v1');
        storage.uidOf = () => Promise.reject(new Error('EIO'));
        assert.equal(await evaluations.markOf('support-rh'), undefined);
    });

    it('refuses a result without any example, and keeps the last one', async () => {
        const { workspaces, take, giveResult, evaluations } = await factory({ definition: 'v1' });
        await giveResult('v1');
        const taken = await take.execute('support-rh', { uid: (await workspaces.uidOf('support-rh')) ?? '', definitionDigest: digestOf('v1'), examples: [] });
        assert.equal(taken.status, 'invalid');
        assert.deepEqual(await evaluations.failingQuestionsOf('support-rh'), [RTT.question]);
    });

    it('shows nothing of a result written while the agent of that name was being deleted', async () => {
        const { workspaces, evaluations } = await factory({ definition: 'v1' });
        const late = { uid: 'uid-of-a-deleted-agent', definitionDigest: digestOf('v1'), outOfDate: false, examples: [{ ...RTT, passed: false }] };
        await workspaces.writeEvaluation('support-rh', JSON.stringify(late));
        assert.equal(await evaluations.markOf('support-rh'), undefined);
        assert.deepEqual(await evaluations.failingQuestionsOf('support-rh'), []);
        assert.equal((await evaluations.viewOf('support-rh')).evaluated, false);
    });

    it('shows nothing for an agent never evaluated', async () => {
        const { evaluations } = await factory({ definition: 'v1' });
        assert.equal(await evaluations.markOf('support-rh'), undefined);
        assert.deepEqual(await evaluations.viewOf('support-rh'), { examples: [], evaluated: false, outOfDate: false, passed: 0, total: 0 });
    });
});

describe('an out-of-date result', () => {
    it('is out of date once the agent has a new definition, and its failures still count', async () => {
        const { workspaces, giveResult, evaluations } = await factory({ definition: 'v1' });
        await giveResult('v1');
        await workspaces.saveDefinition('support-rh', 'v2');
        assert.deepEqual(await evaluations.markOf('support-rh'), { passed: 1, total: 2, outOfDate: true });
        assert.deepEqual(await evaluations.failingQuestionsOf('support-rh'), [RTT.question]);
    });

    it('is out of date on an agent without a definition', async () => {
        const { giveResult, evaluations } = await factory();
        await giveResult('v1');
        assert.equal((await evaluations.markOf('support-rh'))?.outOfDate, true);
    });

    it('is out of date when the evaluator says an example changed', async () => {
        const { giveResult, evaluations } = await factory({ definition: 'v1' });
        await giveResult('v1', true);
        assert.equal((await evaluations.markOf('support-rh'))?.outOfDate, true);
    });

    it('is forgotten with the agent', async () => {
        const { workspaces, giveResult, evaluations } = await factory({ definition: 'v1' });
        await giveResult('v1');
        await workspaces.delete('support-rh');
        assert.equal(await evaluations.markOf('support-rh'), undefined);
    });
});

describe('a factory without an evaluator attached', () => {
    it('neither shows a result kept from before nor lets it hold the agent back', async () => {
        const kept = await factory({ definition: 'v1' });
        await kept.giveResult('v1');
        const without = new AgentEvaluations(kept.workspaces, false);
        assert.equal(await without.markOf('support-rh'), undefined);
        assert.deepEqual(await without.failingQuestionsOf('support-rh'), []);
        assert.deepEqual((await without.viewOf('support-rh')).examples, []);
    });
});
