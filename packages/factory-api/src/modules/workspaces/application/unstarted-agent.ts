import { deletedAgentReason, invalidNameReason, isValidAgentName } from '../domain/agent-name.ts';
import { clashReason } from '../domain/workspace-path.ts';
import type { FileSaving, WorkspaceStorage } from './ports.ts';

// Only a started agent has a workspace: the assistant does not create one by writing a file or an example.
export async function unstartedAgentReason(storage: Pick<WorkspaceStorage, 'files' | 'isDeleted'>, agent: string): Promise<string | undefined> {
    if (!isValidAgentName(agent)) return invalidNameReason(agent);
    if ((await storage.files(agent)) !== undefined) return undefined;
    if (await storage.isDeleted(agent)) return deletedAgentReason(agent);
    return `l'agent « ${agent} » n'est pas démarré : démarrez-le d'abord avec start_agent`;
}

/** Why the storage kept nothing of the file. */
export function unsavedReason(agent: string, path: string, saving: Exclude<FileSaving, { status: 'written' }>): string {
    if (saving.status === 'deleted') return deletedAgentReason(agent);
    return clashReason(path, saving.path);
}
