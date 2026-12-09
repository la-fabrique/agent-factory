import { caseOf, type Example, exampleIdOf } from '../domain/example.ts';
import type { EvaluationStore } from './ports.ts';

export type ExampleRecord = { status: 'recorded'; agent: string; question: string } | { status: 'refused'; reason: string };

export class RecordExample {
    private readonly store: EvaluationStore;

    constructor(store: EvaluationStore) {
        this.store = store;
    }

    async execute({ agent, question, expected }: Example & { agent: string }): Promise<ExampleRecord> {
        const refusal = (await this.store.unstartedReason(agent)) ?? contentRefusal({ question, expected });
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const id = exampleIdOf(question);
        await this.store.writeExample(agent, id, JSON.stringify(caseOf(id, { question, expected }), null, 2));
        return { status: 'recorded', agent, question };
    }
}

function contentRefusal({ question, expected }: Example): string | undefined {
    if (question.trim() === '') return 'la question de l’exemple est vide';
    if (expected.trim() === '') return 'ce que la réponse doit dire est vide';
    return undefined;
}
