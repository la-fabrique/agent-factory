import { AGENT_NAME_RULE, isValidAgentName } from '../../workspaces/index.ts';
import { type Readiness, readinessOf } from '../domain/agent-state.ts';
import type { Workspaces } from './ports.ts';

export class AgentReadiness {
    private readonly workspaces: Workspaces;

    constructor(workspaces: Workspaces) {
        this.workspaces = workspaces;
    }

    async of(name: string): Promise<Readiness> {
        if (!isValidAgentName(name)) return 'none';
        const [draft, readyDigest] = await Promise.all([this.workspaces.draftOf(name), this.workspaces.readyDigestOf(name)]);
        return readinessOf(draft, readyDigest);
    }
}

export const invalidNameReason = (name: string): string | undefined =>
    isValidAgentName(name) ? undefined : `nom d'agent invalide « ${name} » : ${AGENT_NAME_RULE}`;
