import { AGENT_NAME_RULE, deletedAgentReason, isValidAgentName } from '../domain/agent-name.ts';
import { fileTheAssistantMayWrite } from '../domain/workspace-path.ts';
import type { WorkspaceStorage } from './ports.ts';

export type WorkspaceFile = { agent: string; path: string; content: string };

export type FileWrite = { status: 'written'; agent: string; path: string } | { status: 'refused'; reason: string };

export class WriteWorkspaceFile {
    private readonly storage: WorkspaceStorage;

    constructor(storage: WorkspaceStorage) {
        this.storage = storage;
    }

    async execute({ agent, path, content }: WorkspaceFile): Promise<FileWrite> {
        const refusal = await this.agentRefusal(agent);
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const file = fileTheAssistantMayWrite(agent, path);
        if (!file.ok) return { status: 'refused', reason: file.reason };
        await this.storage.write(agent, file.path, content);
        return { status: 'written', agent, path: file.path };
    }

    // Only a started agent has a workspace: the assistant does not create one by writing a file.
    private async agentRefusal(agent: string): Promise<string | undefined> {
        if (!isValidAgentName(agent)) return `nom d'agent invalide « ${agent} » : ${AGENT_NAME_RULE}`;
        if ((await this.storage.files(agent)) !== undefined) return undefined;
        if (await this.storage.isDeleted(agent)) return deletedAgentReason(agent);
        return `l'agent « ${agent} » n'est pas démarré : démarrez-le d'abord avec start_agent`;
    }
}
