import { invalidNameReason } from './agent-readiness.ts';
import type { AgentLock, PlatformAgents, RequestedToolNeeds, WorkspaceRemoval } from './ports.ts';

export type AgentDeletion = { status: 'deleted'; name: string } | { status: 'refused'; reason: string };

type Dependencies = { platform: PlatformAgents; requestedTools: RequestedToolNeeds; workspaces: WorkspaceRemoval; lock: AgentLock };

// Everything is read before anything changes, so a registry that does not respond leaves the agent as it was. Each step
// can run again: deleting again finishes a deletion cut short.
export class DeleteAgent {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    async execute(name: string): Promise<AgentDeletion> {
        const invalid = invalidNameReason(name);
        if (invalid !== undefined) return { status: 'refused', reason: invalid };
        // Held to the end: published again in between, the agent would keep running once deleted.
        return this.deps.lock.run(name, held => this.delete(name, held));
    }

    private async delete(name: string, held: AbortSignal): Promise<AgentDeletion> {
        const owner = await this.deps.platform.ownerOf(name);
        if (owner === 'other') return { status: 'refused', reason: `l'agent « ${name} » n'a pas été publié par la factory : elle ne le supprime pas` };
        // Even when no one declared it: an agent still starting is not declared yet, and would come up after its deletion.
        held.throwIfAborted();
        await this.deps.platform.withdraw(name);
        held.throwIfAborted();
        await this.deps.requestedTools.forget(name);
        held.throwIfAborted();
        await this.deps.workspaces.delete(name);
        return { status: 'deleted', name };
    }
}
