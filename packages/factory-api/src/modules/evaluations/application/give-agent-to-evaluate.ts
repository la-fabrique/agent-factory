import { digestOf } from '../../../shared/digest.ts';
import type { AgentNeeds, AgentProfiles, EvaluationStore } from './ports.ts';

/** The agent an evaluator may run: the definition the workspace holds, by its digest, and what it needs. */
export type EvaluableAgent = AgentNeeds & { digest: string };

export type AgentToEvaluate =
    | { status: 'evaluable'; name: string; uid: string; agent: EvaluableAgent }
    | { status: 'refused'; name: string; uid: string; reason: string }
    | { status: 'unknown'; reason: string };

/** The agent to evaluate and the teams of the creator who asks: the agent runs with the access of its company tools. */
export type EvaluationDemand = { agent: string; creatorTeams: string[] };

// The factory alone checks the company rules: an evaluator runs only what it gets from here.
export class GiveAgentToEvaluate {
    private readonly store: EvaluationStore;
    private readonly profiles: AgentProfiles;

    constructor(deps: { store: EvaluationStore; profiles: AgentProfiles }) {
        this.store = deps.store;
        this.profiles = deps.profiles;
    }

    async execute({ agent, creatorTeams }: EvaluationDemand): Promise<AgentToEvaluate> {
        const unstarted = await this.store.unstartedReason(agent);
        const uid = unstarted === undefined ? await this.store.uidOf(agent) : undefined;
        if (uid === undefined) return { status: 'unknown', reason: unstarted ?? `l'agent « ${agent} » n'existe pas` };
        const definition = await this.store.draftOf(agent);
        if (definition === undefined) {
            const reason = `l'agent « ${agent} » n'a pas de définition à évaluer : terminez-la d'abord avec submit_agent_definition`;
            return { status: 'refused', name: agent, uid, reason };
        }
        const needs = await this.profiles.needsOf(agent, definition, creatorTeams);
        if (typeof needs === 'string') return { status: 'refused', name: agent, uid, reason: needs };
        return { status: 'evaluable', name: agent, uid, agent: { digest: digestOf(definition), ...needs } };
    }
}
