import { type EvaluationMark, type EvaluationView, failingQuestionsOf, isOutOfDate, markOf, storedResultOf, viewOf } from '../domain/evaluation.ts';
import type { EvaluationStore } from './ports.ts';

// What the factory shows of an agent's evaluation, and what keeps it from being ready. Without an evaluator attached,
// no result counts, not even one kept from before: nothing evaluates the agent, so nothing may hold it back.
export class AgentEvaluations {
    private readonly store: EvaluationStore;
    private readonly evaluatorAttached: boolean;

    constructor(store: EvaluationStore, evaluatorAttached: boolean) {
        this.store = store;
        this.evaluatorAttached = evaluatorAttached;
    }

    async viewOf(agent: string): Promise<EvaluationView> {
        const { result, outOfDate } = await this.lastOf(agent);
        return viewOf(result, outOfDate);
    }

    /** Undefined for an agent never evaluated. */
    async markOf(agent: string): Promise<EvaluationMark | undefined> {
        const { result, outOfDate } = await this.lastOf(agent);
        return result === undefined ? undefined : markOf(result, outOfDate);
    }

    /** The questions of the examples that failed on the last evaluation, even an out-of-date one. */
    async failingQuestionsOf(agent: string): Promise<string[]> {
        const { result } = await this.lastOf(agent);
        return result === undefined ? [] : failingQuestionsOf(result);
    }

    private async lastOf(agent: string) {
        if (!this.evaluatorAttached) return { result: undefined, outOfDate: false };
        const [content, definition] = await Promise.all([this.store.lastEvaluation(agent), this.store.draftOf(agent)]);
        const stored = storedResultOf(content);
        // A result written while its agent was being deleted outlives it: it must not show on a new agent of that name.
        const result = stored !== undefined && stored.uid === (await this.store.uidOf(agent).catch(() => undefined)) ? stored : undefined;
        return { result, outOfDate: result !== undefined && isOutOfDate(result, definition) };
    }
}
