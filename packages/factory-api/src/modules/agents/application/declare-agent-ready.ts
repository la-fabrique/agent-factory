import { awaitedBy } from '../../tool-requests/index.ts';
import { digestOf } from '../domain/agent-state.ts';
import { invalidNameReason } from './agent-readiness.ts';
import type { RequestedTools, Workspaces } from './ports.ts';

export type ReadyDeclaration = { status: 'ready'; name: string } | { status: 'refused'; reason: string };

export class DeclareAgentReady {
    private readonly workspaces: Workspaces;
    private readonly requestedTools: RequestedTools;

    constructor(deps: { workspaces: Workspaces; requestedTools: RequestedTools }) {
        this.workspaces = deps.workspaces;
        this.requestedTools = deps.requestedTools;
    }

    async execute(name: string): Promise<ReadyDeclaration> {
        const invalid = invalidNameReason(name);
        if (invalid !== undefined) return { status: 'refused', reason: invalid };
        const draft = await this.workspaces.draftOf(name);
        if (draft === undefined)
            return { status: 'refused', reason: `aucun brouillon de l'agent « ${name} » : l'assistant doit d'abord en terminer la définition` };
        const { waitsFor } = awaitedBy(name, await this.requestedTools.list());
        if (waitsFor.length > 0) return { status: 'refused', reason: `l'agent « ${name} » attend ${waitedToolsText(waitsFor)}` };
        await this.workspaces.markReady(name, digestOf(draft));
        return { status: 'ready', name };
    }
}

const waitedToolsText = (tools: string[]): string =>
    tools.length === 1 ? `l'outil « ${tools[0]} »` : `les outils ${tools.map(tool => `« ${tool} »`).join(', ')}`;
