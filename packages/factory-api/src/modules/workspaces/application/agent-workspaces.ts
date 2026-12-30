import { definitionPath, isValidAgentName } from '../domain/agent-name.ts';
import type { AgentFiles } from '../domain/loaded-agent-files.ts';
import { NEED_PATH } from './change-agent.ts';
import type { WorkspaceStorage } from './ports.ts';
import { unsavedReason, unstartedAgentReason } from './unstarted-agent.ts';

// What the other modules keep in the workspaces: the agents, their checked definition, the ready marks and the
// published versions.
export class AgentWorkspaces {
    private readonly storage: WorkspaceStorage;

    constructor(storage: WorkspaceStorage) {
        this.storage = storage;
    }

    async names(): Promise<string[]> {
        return (await this.storage.names()).filter(isValidAgentName);
    }

    uidOf(name: string): Promise<string | undefined> {
        return isValidAgentName(name) ? this.storage.uidOf(name) : Promise.resolve(undefined);
    }

    /** What read gives of the agent, with the uid it was read under, absent when the storage cannot give one; undefined
     * for an agent without a workspace. */
    async readUnderUid<T>(name: string, read: () => Promise<T>): Promise<{ uid?: string; value: T } | undefined> {
        const before = await this.identityOf(name);
        if (before === undefined) return undefined;
        const value = await read();
        // The agent may be deleted and its name given again meanwhile: what was read would pass for the new agent's.
        const after = await this.identityOf(name);
        return after !== undefined && after.uid === before.uid ? { ...after, value } : this.readUnderUid(name, read);
    }

    // A uid that cannot be read must not keep Paul from reading his agent.
    private async identityOf(name: string): Promise<{ uid?: string } | undefined> {
        try {
            const uid = await this.uidOf(name);
            return uid === undefined ? undefined : { uid };
        } catch {
            return {};
        }
    }

    /** The last checked definition of the agent, undefined without one. */
    draftOf(name: string): Promise<string | undefined> {
        return isValidAgentName(name) ? this.storage.read(name, definitionPath(name)) : Promise.resolve(undefined);
    }

    /** Every file of the agent with its content, as they are at one moment; undefined for an unknown agent. */
    filesOf(name: string): Promise<AgentFiles | undefined> {
        return isValidAgentName(name) ? this.storage.contents(name) : Promise.resolve(undefined);
    }

    // Only a checked definition reaches this point. An agent the assistant never started gets its workspace here.
    async saveDefinition(name: string, yaml: string): Promise<void> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        const saving = await this.storage.write(name, definitionPath(name), yaml);
        if (saving.status !== 'written') throw new Error(unsavedReason(name, definitionPath(name), saving));
    }

    /** Keeps a new agent with all its files, whose definition is checked; false, and nothing kept, when the name is taken. */
    async createWith(name: string, files: AgentFiles): Promise<boolean> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        return this.storage.create(name, files);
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

    /** Keeps the workspace as a published version and gives the digest of its files; refuses a workspace whose
     * definition is no longer the one declared ready. The need stays out: the agent does not run it, and a change of
     * its groups alone must not restart the agent. */
    async freezeVersion(name: string, readyDigest: string): Promise<string> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        const version = await this.storage.freezeVersion(name, { path: definitionPath(name), digest: readyDigest }, [NEED_PATH]);
        if (version === undefined) throw new Error("sa définition a changé depuis qu'elle a été déclarée prête");
        return version;
    }

    lastEvaluation(name: string): Promise<string | undefined> {
        return isValidAgentName(name) ? this.storage.lastEvaluation(name) : Promise.resolve(undefined);
    }

    async writeEvaluation(name: string, result: string): Promise<void> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        await this.storage.writeEvaluation(name, result);
    }

    /** Why the agent has no workspace to work on; undefined when it has one. */
    unstartedReason(name: string): Promise<string | undefined> {
        return unstartedAgentReason(this.storage, name);
    }

    async delete(name: string): Promise<void> {
        if (!isValidAgentName(name)) throw new Error(`nom d'agent invalide « ${name} »`);
        await this.storage.delete(name);
    }
}
