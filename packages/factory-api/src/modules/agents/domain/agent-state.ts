import { digestOf } from '../../../shared/digest.ts';

export type Readiness = 'none' | 'draft' | 'ready';

export const AGENT_STATES = ['in-progress', 'draft', 'ready', 'published'] as const;

export type AgentState = (typeof AGENT_STATES)[number];

export const isAgentState = (state: unknown): state is AgentState => AGENT_STATES.some(known => known === state);

/** The tools the agent waits for keep it from being ready; a refused one blocks it, since it will never come. */
export type Agent = {
    name: string;
    /** What a brick outside the factory keeps the agent's data under: a later agent of the same name has another.
     * Absent for an agent the factory never prepared. */
    uid?: string;
    state: AgentState;
    /** False for an agent published on the platform that the factory never prepared: it has nothing to show of it. */
    hasWorkspace: boolean;
    waitsFor: string[];
    blockedBy: string[];
    /** Absent for an agent never evaluated. */
    evaluation?: { passed: number; total: number; outOfDate: boolean };
    /** Why the factory withdrew the agent from the chat; absent when it did not, or once it is published again. */
    deactivation?: string;
    /** The definition a published agent will run once published again; absent when it runs its last definition. */
    newVersion?: NewVersion;
};

export type NewVersion = 'draft' | 'ready';

/** Digests of the agent's definitions: its last draft, the one declared ready and the one it was published with. */
export type Digests = { draft?: string; ready?: string; published?: string };

// Without the published digest (an agent published before the factory recorded it), only a draft tells that the agent
// changed since: a ready definition may be the one running.
export function newVersionOf({ draft, ready, published }: Digests): NewVersion | undefined {
    if (draft === undefined || draft === published) return undefined;
    if (draft !== ready) return 'draft';
    return published === undefined ? undefined : 'ready';
}

// The ready mark keeps the digest of the draft Paul declared ready: a new draft no longer matches it, so the agent
// is a draft again without anything to erase.
export function readinessOf(draft: string | undefined, readyDigest: string | undefined): Readiness {
    if (draft === undefined) return 'none';
    return readyDigest === digestOf(draft) ? 'ready' : 'draft';
}

// A published agent may have a newer draft: the furthest state is shown. An agent listed without a definition has
// only its workspace.
export function stateOf(readiness: Readiness, published: boolean): AgentState {
    if (published) return 'published';
    return readiness === 'none' ? 'in-progress' : readiness;
}
