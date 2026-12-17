import type { Authorization, EvaluationStore, Factory, FactoryAgent } from './ports.ts';

// Each read of an agent from the factory also drops what the evaluator kept of a deleted agent of the same name: the
// factory never tells the evaluator about a deletion.
export async function knownAgentOf(factory: Factory, store: EvaluationStore, name: string, as: Authorization): Promise<FactoryAgent | string> {
    const agent = await factory.agentOf(name, as);
    if ('unknown' in agent) {
        if (agent.gone) await store.forgetOthers(name);
        return agent.unknown;
    }
    await store.forgetOthers(name, agent.uid);
    return agent;
}
