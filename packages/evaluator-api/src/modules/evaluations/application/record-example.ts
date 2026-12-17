import { examplesChanged, factoryResultOf, summaryOf } from '../domain/evaluation.ts';
import { caseOf, type Example, exampleIdOf, examplesById } from '../domain/example.ts';
import { knownAgentOf } from './known-agent.ts';
import type { Authorization, EvaluationStore, Factory, FactoryAgent } from './ports.ts';

export type ExampleRecord = { status: 'recorded'; agent: string; question: string } | { status: 'refused'; reason: string };

export class RecordExample {
    private readonly factory: Factory;
    private readonly store: EvaluationStore;

    constructor(deps: { factory: Factory; store: EvaluationStore }) {
        this.factory = deps.factory;
        this.store = deps.store;
    }

    async execute({ agent, question, expected, as }: Example & { agent: string; as: Authorization }): Promise<ExampleRecord> {
        const known = await knownAgentOf(this.factory, this.store, agent, as);
        if (typeof known === 'string') return { status: 'refused', reason: known };
        const refusal = contentRefusal({ question, expected });
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const id = exampleIdOf(question);
        await this.store.writeExample(known, id, JSON.stringify(caseOf(id, { question, expected }), null, 2));
        await this.giveOutOfDateResult(known, as);
        return { status: 'recorded', agent, question };
    }

    // The factory shows the last result next to the agent: once an example changes, it must show it out of date.
    private async giveOutOfDateResult(agent: FactoryAgent, as: Authorization): Promise<void> {
        const [examples, summary] = await Promise.all([this.store.examples(agent.uid), this.store.lastEvaluation(agent.uid).then(summaryOf)]);
        if (summary === undefined || !examplesChanged(summary, examples)) return;
        await this.factory.giveResult(agent.name, factoryResultOf(agent.uid, examplesById(examples), summary, true), as);
    }
}

function contentRefusal({ question, expected }: Example): string | undefined {
    if (question.trim() === '') return 'la question de l’exemple est vide';
    if (expected.trim() === '') return 'ce que la réponse doit dire est vide';
    return undefined;
}
