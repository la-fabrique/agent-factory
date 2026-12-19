import { AGENT_NAME_RULE, definitionPath, deletedAgentReason, isValidAgentName } from '../domain/agent-name.ts';
import type { WorkspaceStorage } from './ports.ts';

// The file the assistant writes the need in, and starts again from when the agent changes.
export const NEED_PATH = 'need.md';

/** need and definition: absent when the workspace has none yet. */
export type AgentChange = { status: 'opened'; name: string; need?: string; definition?: string } | { status: 'refused'; reason: string };

// Changing an agent never starts a new one: the agent keeps its name and its workspace.
export class ChangeAgent {
    private readonly storage: WorkspaceStorage;

    constructor(storage: WorkspaceStorage) {
        this.storage = storage;
    }

    async execute(name: string): Promise<AgentChange> {
        if (!isValidAgentName(name)) return { status: 'refused', reason: `nom d'agent invalide « ${name} » : ${AGENT_NAME_RULE}` };
        if ((await this.storage.files(name)) === undefined) return { status: 'refused', reason: await this.unknownReason(name) };
        const [need, definition] = await Promise.all([this.storage.read(name, NEED_PATH), this.storage.read(name, definitionPath(name))]);
        return { status: 'opened', name, ...(need === undefined ? {} : { need }), ...(definition === undefined ? {} : { definition }) };
    }

    private async unknownReason(name: string): Promise<string> {
        if (await this.storage.isDeleted(name)) return deletedAgentReason(name);
        return `la factory n'a pas d'agent « ${name} » : demandez à l'utilisateur le nom d'un agent qu'elle connaît`;
    }
}
