import { digestOf } from '../../../shared/digest.ts';
import {
    type EvaluationMark,
    type EvaluationSummary,
    type ExampleView,
    evaluatedExamplesOf,
    examplesDigestOf,
    markOf,
    resultsFor
} from '../domain/evaluation.ts';
import { examplesById } from '../domain/example.ts';
import type { EvaluationStore, Evaluator } from './ports.ts';

export type EvaluationRun = ({ status: 'evaluated'; agent: string; examples: ExampleView[] } & EvaluationMark) | { status: 'refused'; reason: string };

export class EvaluateAgent {
    private readonly store: EvaluationStore;
    private readonly evaluator: Evaluator;

    constructor(deps: { store: EvaluationStore; evaluator: Evaluator }) {
        this.store = deps.store;
        this.evaluator = deps.evaluator;
    }

    async execute(agent: string): Promise<EvaluationRun> {
        const refusal = await this.store.unstartedReason(agent);
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const definition = await this.store.draftOf(agent);
        if (definition === undefined)
            return { status: 'refused', reason: `l'agent « ${agent} » n'a pas de définition à évaluer : terminez-la d'abord avec submit_agent_definition` };
        const examples = await this.store.examples(agent);
        if (examples.size === 0) return { status: 'refused', reason: `l'agent « ${agent} » n'a aucun exemple à évaluer : ajoutez-en avec add_example` };
        const run = await this.evaluator.run(agent);
        if (!run.ok) return { status: 'refused', reason: run.reason };
        const summary: EvaluationSummary = {
            definitionDigest: digestOf(definition),
            examplesDigest: examplesDigestOf(examples),
            results: resultsFor([...examples.keys()], run.results)
        };
        await this.store.writeEvaluation(agent, JSON.stringify(summary), run.report);
        // Each example's result goes back to the assistant, which tells Paul which fail and why.
        return { status: 'evaluated', agent, ...markOf(summary, false), examples: evaluatedExamplesOf(examplesById(examples), summary) };
    }
}
