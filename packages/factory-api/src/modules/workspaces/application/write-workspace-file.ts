import { fileTheAssistantMayWrite } from '../domain/workspace-path.ts';
import type { WorkspaceStorage } from './ports.ts';
import { unsavedReason, unstartedAgentReason } from './unstarted-agent.ts';

export type WorkspaceFile = { agent: string; path: string; content: string };

export type FileWrite = { status: 'written'; agent: string; path: string } | { status: 'refused'; reason: string };

export class WriteWorkspaceFile {
    private readonly storage: WorkspaceStorage;

    constructor(storage: WorkspaceStorage) {
        this.storage = storage;
    }

    async execute({ agent, path, content }: WorkspaceFile): Promise<FileWrite> {
        const refusal = await unstartedAgentReason(this.storage, agent);
        if (refusal !== undefined) return { status: 'refused', reason: refusal };
        const file = fileTheAssistantMayWrite(agent, path);
        if (!file.ok) return { status: 'refused', reason: file.reason };
        const saving = await this.storage.write(agent, file.path, content);
        if (saving.status !== 'written') return { status: 'refused', reason: unsavedReason(agent, file.path, saving) };
        return { status: 'written', agent, path: file.path };
    }
}
