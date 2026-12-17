import {
    type EvaluationMark,
    type EvaluationSummary,
    type ExampleView,
    evaluatedExamplesOf,
    evaluatedResultsOf,
    examplesDigestOf,
    factoryResultOf,
    markOf,
    resultsFor
} from '../domain/evaluation.ts';
import { examplesById } from '../domain/example.ts';
import { knownAgentOf } from './known-agent.ts';
import type { Authorization, EvaluationStore, Factory, Runner } from './ports.ts';

export type EvaluationRun = ({ status: 'evaluated'; agent: string; examples: ExampleView[] } & EvaluationMark) | { status: 'refused'; reason: string };

/** The agent to evaluate and the token of the person who asks: the factory checks their teams against its tools. */
export type EvaluationDemand = { agent: string; as: Authorization };

export class EvaluateAgent {
    private readonly factory: Factory;
    private readonly store: EvaluationStore;
    private readonly runner: Runner;

    constructor(deps: { factory: Factory; store: EvaluationStore; runner: Runner }) {
        this.factory = deps.factory;
        this.store = deps.store;
        this.runner = deps.runner;
    }

    async execute({ agent, as }: EvaluationDemand): Promise<EvaluationRun> {
        const known = await knownAgentOf(this.factory, this.store, agent, as);
        if (typeof known === 'string') return { status: 'refused', reason: known };
        const { uid, evaluable } = known;
        if (evaluable === undefined) return { status: 'refused', reason: known.refusal ?? `l'agent « ${agent} » ne peut pas être évalué` };
        const cases = await this.store.examples(uid);
        const examples = examplesById(cases);
        if (examples.size === 0) return { status: 'refused', reason: `l'agent « ${agent} » n'a aucun exemple à évaluer : ajoutez-en avec add_example` };
        const { digest, llm, tools } = evaluable;
        const run = await this.runner.run({ name: agent, digest, llm, tools, examples: [...examples].map(([id, example]) => ({ id, ...example })) });
        if (!run.ok) return { status: 'refused', reason: run.reason };
        const summary: EvaluationSummary = {
            definitionDigest: digest,
            examplesDigest: examplesDigestOf(cases),
            results: resultsFor([...cases.keys()], run.results)
        };
        // Each result keeps its question and expected answer as they were: Paul may change an example after.
        const kept = { ...summary, at: new Date().toISOString(), results: evaluatedResultsOf(examples, summary) };
        await this.store.writeEvaluation(uid, JSON.stringify(kept), run.report);
        if (!(await this.factory.giveResult(agent, factoryResultOf(uid, examples, summary, false), as))) {
            return { status: 'refused', reason: `l'agent « ${agent} » a été supprimé pendant son évaluation` };
        }
        // Each example's result goes back to the assistant, which tells Paul which fail and why.
        return { status: 'evaluated', agent, ...markOf(summary, false), examples: evaluatedExamplesOf(examples, summary) };
    }
}
