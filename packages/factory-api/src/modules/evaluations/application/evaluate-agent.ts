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
import type { AgentProfiles, EvaluationStore, Evaluator } from './ports.ts';

export type EvaluationRun = ({ status: 'evaluated'; agent: string; examples: ExampleView[] } & EvaluationMark) | { status: 'refused'; reason: string };

/** The agent to evaluate and the teams of the creator who asks: the agent runs with the access of its company tools. */
export type EvaluationDemand = { agent: string; creatorTeams: string[] };

export class EvaluateAgent {
    private readonly store: EvaluationStore;
    private readonly evaluator: Evaluator;
    private readonly profiles: AgentProfiles;

    constructor(deps: { store: EvaluationStore; evaluator: Evaluator; profiles: AgentProfiles }) {
        this.store = deps.store;
        this.evaluator = deps.evaluator;
        this.profiles = deps.profiles;
    }

    async execute({ agent, creatorTeams }: EvaluationDemand): Promise<EvaluationRun> {
        const refusal = await this.store.unstartedReason(agent);
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const definition = await this.store.draftOf(agent);
        if (definition === undefined)
            return { status: 'refused', reason: `l'agent « ${agent} » n'a pas de définition à évaluer : terminez-la d'abord avec submit_agent_definition` };
        const examples = await this.store.examples(agent);
        if (examples.size === 0) return { status: 'refused', reason: `l'agent « ${agent} » n'a aucun exemple à évaluer : ajoutez-en avec add_example` };
        const needs = await this.profiles.needsOf(agent, definition, creatorTeams);
        if (typeof needs === 'string') return { status: 'refused', reason: needs };
        const readable = [...examplesById(examples)].map(([id, example]) => ({ id, ...example }));
        if (readable.length === 0) return { status: 'refused', reason: `aucun exemple de l'agent « ${agent} » n'est lisible : ajoutez-en avec add_example` };
        const run = await this.evaluator.run({ name: agent, digest: digestOf(definition), ...needs, examples: readable });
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
