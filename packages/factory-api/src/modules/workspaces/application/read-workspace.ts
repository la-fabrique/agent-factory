import { isValidAgentName } from '../domain/agent-name.ts';
import { workspacePathOf } from '../domain/workspace-path.ts';
import type { WorkspaceStorage } from './ports.ts';

// Reading only: Paul follows the workspace, the assistant alone changes it.
export class ReadWorkspace {
    private readonly storage: WorkspaceStorage;

    constructor(storage: WorkspaceStorage) {
        this.storage = storage;
    }

    /** The workspace's files, sorted; undefined when the agent has no workspace. */
    async files(agent: string): Promise<string[] | undefined> {
        if (!isValidAgentName(agent)) return undefined;
        return (await this.storage.files(agent))?.sort();
    }

    /** The file's content; undefined when there is no such file in the agent's workspace. */
    async file(agent: string, path: string): Promise<string | undefined> {
        const file = workspacePathOf(path);
        if (!isValidAgentName(agent) || !file.ok) return undefined;
        return this.storage.read(agent, file.path);
    }
}
