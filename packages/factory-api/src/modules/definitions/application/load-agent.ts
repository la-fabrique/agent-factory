import { invalidNameReason, isValidAgentName, type LoadedFile, loadedAgentFilesOf } from '../../workspaces/index.ts';
import type { CheckAgentDefinition } from './check-agent-definition.ts';
import type { NewAgentStore } from './ports.ts';

/** A whole agent the assistant hands over, its definition among its files, for the teams of the creator it acts for. */
export type AgentToLoad = { name: string; files: LoadedFile[]; creatorTeams: string[] };

export type LoadingResult = { status: 'loaded'; name: string } | { status: 'refused'; reasons: string[] };

type Dependencies = { check: CheckAgentDefinition; store: NewAgentStore };

export class LoadAgent {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    // The name is not made readable, as when an agent is started: the definition's file carries it.
    async execute({ name, files, creatorTeams }: AgentToLoad): Promise<LoadingResult> {
        if (!isValidAgentName(name)) return refused(invalidNameReason(name));
        const loaded = loadedAgentFilesOf(name, files);
        if (!loaded.ok) return refused(loaded.reason);
        const reasons = await this.deps.check.refusalsOf(loaded.definition, creatorTeams);
        if (reasons.length > 0) return { status: 'refused', reasons };
        // Only the storage tells whether the name is free: another agent may take it during the checks.
        if (await this.deps.store.create(name, loaded.files)) return { status: 'loaded', name };
        return refused(`le nom « ${name} » est déjà pris par un autre agent, qu'un chargement ne remplace jamais`);
    }
}

const refused = (reason: string): LoadingResult => ({ status: 'refused', reasons: [reason] });
