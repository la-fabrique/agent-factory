import { definitionPath, deletedAgentReason, isValidAgentName } from '../domain/agent-name.ts';
import type { WorkspaceStorage } from './ports.ts';

// What the other modules keep in the workspaces: the agents, their checked definition and the ready marks.
export class AgentWorkspaces {
    private readonly storage: WorkspaceStorage;

    constructor(storage: WorkspaceStorage) {
        this.storage = storage;
    }

    async names(): Promise<string[]> {
        return (await this.storage.names()).filter(isValidAgentName);
    }

    /** The last checked definition of the agent, undefined without one. */
    draftOf(name: string): Promise<string | undefined> {
        return isValidAgentName(name) ? this.storage.read(name, definitionPath(name)) : Promise.resolve(undefined);
    }

    // Only a checked definition reaches this point. An agent the assistant never started gets its workspace here.
    async saveDefinition(name: string, yaml: string): Promise<void> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        if (await this.storage.isDeleted(name)) throw new Error(deletedAgentReason(name));
        await this.storage.write(name, definitionPath(name), yaml);
    }

    readyDigestOf(name: string): Promise<string | undefined> {
        return isValidAgentName(name) ? this.storage.readyDigestOf(name) : Promise.resolve(undefined);
    }

    async markReady(name: string, digest: string): Promise<void> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        await this.storage.markReady(name, digest);
    }

    async eraseReady(name: string): Promise<void> {
        if (isValidAgentName(name)) await this.storage.eraseReady(name);
    }

    async delete(name: string): Promise<void> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        await this.storage.delete(name);
    }
}
