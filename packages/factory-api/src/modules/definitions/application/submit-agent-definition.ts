import { AGENT_NAME_RULE, isValidAgentName } from '../../workspaces/index.ts';
import type { CheckAgentDefinition } from './check-agent-definition.ts';
import type { DefinitionStore } from './ports.ts';

/** The definition the assistant submits, for the teams of the creator it acts for. */
export type Submission = { name: string; yaml: string; creatorTeams: string[] };

export type SubmissionResult = { status: 'accepted'; name: string } | { status: 'refused'; reasons: string[] };

type Dependencies = { check: CheckAgentDefinition; store: DefinitionStore };

export class SubmitAgentDefinition {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    async execute({ name, yaml, creatorTeams }: Submission): Promise<SubmissionResult> {
        if (!isValidAgentName(name)) return { status: 'refused', reasons: [`nom « ${name} » invalide : ${AGENT_NAME_RULE}`] };
        const reasons = await this.deps.check.refusalsOf(yaml, creatorTeams);
        if (reasons.length > 0) return { status: 'refused', reasons };
        await this.deps.store.save(name, yaml);
        return { status: 'accepted', name };
    }
}
