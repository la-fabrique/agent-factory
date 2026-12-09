import { digestOf } from '../domain/agent-state.ts';
import { invalidNameReason } from './agent-readiness.ts';
import type { Workspaces } from './ports.ts';

export type ReadyDeclaration = { status: 'ready'; name: string } | { status: 'refused'; reason: string };

export class DeclareAgentReady {
    private readonly workspaces: Workspaces;

    constructor(workspaces: Workspaces) {
        this.workspaces = workspaces;
    }

    async execute(name: string): Promise<ReadyDeclaration> {
        const invalid = invalidNameReason(name);
        if (invalid !== undefined) return { status: 'refused', reason: invalid };
        const draft = await this.workspaces.draftOf(name);
        if (draft === undefined)
            return { status: 'refused', reason: `aucun brouillon de l'agent « ${name} » : l'assistant doit d'abord en terminer la définition` };
        await this.workspaces.markReady(name, digestOf(draft));
        return { status: 'ready', name };
    }
}
