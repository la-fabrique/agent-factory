import { type EvaluationMark, markOf, summaryOf } from '../domain/evaluation.ts';
import { exampleIdOf } from '../domain/example.ts';
import { type EvaluationEntry, type EvaluationRecord, type ExampleHistory, entryOf, historyOf, recordOf } from '../domain/history.ts';
import { knownAgentOf } from './known-agent.ts';
import type { Authorization, EvaluationStore, Factory } from './ports.ts';

/** An agent of the factory, with how it fared on its last evaluation; never evaluated without `last`. */
export type EvaluatedAgent = { name: string; evaluations: number; last?: Omit<EvaluationMark, 'outOfDate'> };

/** What the person reads, or why the agent is not theirs to read. */
export type Reading<T> = { status: 'read'; value: T } | { status: 'unknown'; reason: string };

// What Paul browses in the evaluator: the agents the factory shows him.
export class BrowseEvaluations {
    private readonly factory: Factory;
    private readonly store: EvaluationStore;

    constructor(deps: { factory: Factory; store: EvaluationStore }) {
        this.factory = deps.factory;
        this.store = deps.store;
    }

    async agents(as: Authorization): Promise<EvaluatedAgent[]> {
        const agents = await this.factory.agentsOf(as);
        return Promise.all(
            agents.map(async ({ name, uid }) => {
                const [evaluations, last] = await Promise.all([this.store.evaluations(uid), this.store.lastEvaluation(uid).then(summaryOf)]);
                if (last === undefined) return { name, evaluations: evaluations.length };
                const { passed, total } = markOf(last, false);
                return { name, evaluations: evaluations.length, last: { passed, total } };
            })
        );
    }

    async evaluationsOf(agent: string, as: Authorization): Promise<Reading<EvaluationEntry[]>> {
        const records = await this.recordsOf(agent, as);
        return records.status === 'read' ? { status: 'read', value: records.value.map(entryOf) } : records;
    }

    async evaluationOf(agent: string, id: string, as: Authorization): Promise<Reading<EvaluationRecord>> {
        const records = await this.recordsOf(agent, as);
        if (records.status !== 'read') return records;
        const record = records.value.find(candidate => candidate.id === id);
        return record === undefined ? { status: 'unknown', reason: `l'agent « ${agent} » n'a pas d'évaluation « ${id} »` } : { status: 'read', value: record };
    }

    async exampleOf(agent: string, question: string, as: Authorization): Promise<Reading<ExampleHistory>> {
        const records = await this.recordsOf(agent, as);
        if (records.status !== 'read') return records;
        const history = historyOf(records.value, exampleIdOf(question));
        return history === undefined ? { status: 'unknown', reason: `l'exemple « ${question} » n'a jamais été évalué` } : { status: 'read', value: history };
    }

    private async recordsOf(agent: string, as: Authorization): Promise<Reading<EvaluationRecord[]>> {
        const known = await knownAgentOf(this.factory, this.store, agent, as);
        if (typeof known === 'string') return { status: 'unknown', reason: known };
        const kept = await this.store.evaluations(known.uid);
        return { status: 'read', value: kept.flatMap(({ id, summary }) => recordOf(id, summary) ?? []) };
    }
}
