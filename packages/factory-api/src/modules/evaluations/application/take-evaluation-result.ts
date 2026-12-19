import type { Json } from '../../../shared/json.ts';
import { resultOf } from '../domain/evaluation.ts';
import type { EvaluationStore } from './ports.ts';

export type ResultTaking = { status: 'taken' } | { status: 'invalid'; reason: string } | { status: 'unknown'; reason: string };

export class TakeEvaluationResult {
    private readonly store: EvaluationStore;

    constructor(store: EvaluationStore) {
        this.store = store;
    }

    async execute(agent: string, body: Json | undefined): Promise<ResultTaking> {
        const result = resultOf(body);
        if (typeof result === 'string') return { status: 'invalid', reason: result };
        // A result for a deleted agent must not show on a new agent that took its name.
        if ((await this.store.unstartedReason(agent)) !== undefined || (await this.store.uidOf(agent)) !== result.uid) {
            return { status: 'unknown', reason: `l'agent « ${agent} » évalué n'existe plus dans la factory` };
        }
        await this.store.writeEvaluation(agent, JSON.stringify(result));
        return { status: 'taken' };
    }
}
