import { type EvaluationView, examplesChanged, summaryOf, viewOf } from '../domain/evaluation.ts';
import { examplesById } from '../domain/example.ts';
import { knownAgentOf } from './known-agent.ts';
import type { Authorization, EvaluationStore, Factory } from './ports.ts';

export type ExamplesReading = ({ status: 'known'; agent: string } & EvaluationView) | { status: 'unknown'; reason: string };

// What Paul reads of an agent in the evaluator: its examples, with their result on the last evaluation.
export class AgentExamples {
    private readonly factory: Factory;
    private readonly store: EvaluationStore;

    constructor(deps: { factory: Factory; store: EvaluationStore }) {
        this.factory = deps.factory;
        this.store = deps.store;
    }

    async of(agent: string, as: Authorization): Promise<ExamplesReading> {
        const known = await knownAgentOf(this.factory, this.store, agent, as);
        if (typeof known === 'string') return { status: 'unknown', reason: known };
        const [cases, summary] = await Promise.all([this.store.examples(known.uid), this.store.lastEvaluation(known.uid).then(summaryOf)]);
        const outOfDate = summary !== undefined && examplesChanged(summary, cases);
        return { status: 'known', agent, ...viewOf(examplesById(cases), summary, outOfDate) };
    }
}
