import { AGENT_NAME_RULE, deletedAgentReason, isValidAgentName } from '../domain/agent-name.ts';
import type { WorkspaceStorage } from './ports.ts';

// Only a started agent has a workspace: the assistant does not create one by writing a file or an example.
export async function unstartedAgentReason(storage: Pick<WorkspaceStorage, 'files' | 'isDeleted'>, agent: string): Promise<string | undefined> {
    if (!isValidAgentName(agent)) return `nom d'agent invalide « ${agent} » : ${AGENT_NAME_RULE}`;
    if ((await storage.files(agent)) !== undefined) return undefined;
    if (await storage.isDeleted(agent)) return deletedAgentReason(agent);
    return `l'agent « ${agent} » n'est pas démarré : démarrez-le d'abord avec start_agent`;
}
