import { AGENT_NAME_RULE, freeNameFor, normalizeAgentName } from '../domain/agent-name.ts';
import type { WorkspaceStorage } from './ports.ts';

export type AgentStart = { status: 'started'; name: string; uid: string } | { status: 'refused'; reason: string; suggestedName?: string };

export class StartAgent {
    private readonly storage: WorkspaceStorage;

    constructor(storage: WorkspaceStorage) {
        this.storage = storage;
    }

    async execute(requestedName: string): Promise<AgentStart> {
        const name = normalizeAgentName(requestedName);
        if (name === undefined) return { status: 'refused', reason: `nom d'agent invalide « ${requestedName} » : ${AGENT_NAME_RULE}` };
        if (await this.storage.create(name)) return { status: 'started', name, uid: await this.uidOf(name) };
        const taken = new Set(await this.storage.names());
        const suggestedName = freeNameFor(name, candidate => taken.has(candidate));
        return {
            status: 'refused',
            reason: `le nom « ${name} » est déjà pris par un autre agent : proposez « ${suggestedName} » ou un autre nom`,
            suggestedName
        };
    }

    private async uidOf(name: string): Promise<string> {
        const uid = await this.storage.uidOf(name);
        if (uid === undefined) throw new Error(`l'agent « ${name} » n'a pas d'identifiant`);
        return uid;
    }
}
