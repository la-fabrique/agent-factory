import { type EvaluationMark, type EvaluationView, failedExamplesOf, isOutOfDate, markOf, summaryOf, viewOf } from '../domain/evaluation.ts';
import { type Example, exampleOf } from '../domain/example.ts';
import type { EvaluationStore } from './ports.ts';

// What the factory shows of an agent's evaluation, and what keeps it from being ready.
export class AgentEvaluations {
    private readonly store: EvaluationStore;

    constructor(store: EvaluationStore) {
        this.store = store;
    }

    async viewOf(agent: string): Promise<EvaluationView> {
        const { examples, summary, outOfDate } = await this.lastOf(agent);
        return viewOf(examplesById(examples), summary, outOfDate);
    }

    /** Undefined for an agent never evaluated. */
    async markOf(agent: string): Promise<EvaluationMark | undefined> {
        const { summary, outOfDate } = await this.lastOf(agent);
        return summary === undefined ? undefined : markOf(summary, outOfDate);
    }

    /** The questions of the examples that failed on the last evaluation, even an out-of-date one. */
    async failingQuestionsOf(agent: string): Promise<string[]> {
        const { examples, summary } = await this.lastOf(agent);
        if (summary === undefined) return [];
        const questions = examplesById(examples);
        return failedExamplesOf(summary).map(result => questions.get(result.id)?.question ?? result.id);
    }

    private async lastOf(agent: string) {
        const [examples, content, definition] = await Promise.all([this.store.examples(agent), this.store.lastEvaluation(agent), this.store.draftOf(agent)]);
        const summary = summaryOf(content);
        return { examples, summary, outOfDate: summary !== undefined && isOutOfDate(summary, definition, examples) };
    }
}

function examplesById(cases: Map<string, string>): Map<string, Example> {
    return new Map(
        [...cases].flatMap(([id, content]): [string, Example][] => {
            const example = exampleOf(content);
            return example === undefined ? [] : [[id, example]];
        })
    );
}
