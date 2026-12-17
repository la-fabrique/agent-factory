import type { EvaluationStore } from '../src/modules/evaluations/index.ts';

// In-memory store: the examples and the last summary of each agent uid, with its name.
export function inMemoryStore(): EvaluationStore {
    const names = new Map<string, string>();
    const examples = new Map<string, Map<string, string>>();
    const evaluations = new Map<string, string>();
    const history = new Map<string, { id: string; summary: string }[]>();
    return {
        examples: async uid => new Map(examples.get(uid) ?? []),
        writeExample: async ({ name, uid }, id, content) => {
            names.set(uid, name);
            examples.set(uid, (examples.get(uid) ?? new Map()).set(id, content));
        },
        lastEvaluation: async uid => evaluations.get(uid),
        writeEvaluation: async (uid, summary) => {
            evaluations.set(uid, summary);
            const kept = history.get(uid) ?? [];
            history.set(uid, [{ id: `evaluation-${kept.length + 1}`, summary }, ...kept]);
        },
        evaluations: async uid => history.get(uid) ?? [],
        forgetOthers: async (name, uid) => {
            for (const [kept, keptName] of names) {
                if (keptName !== name || kept === uid) continue;
                names.delete(kept);
                examples.delete(kept);
                evaluations.delete(kept);
                history.delete(kept);
            }
        }
    };
}
