import { digestOf } from '../../../shared/digest.ts';
import { awaitedBy } from '../../tool-requests/index.ts';
import { invalidNameReason } from './agent-readiness.ts';
import type { Evaluations, RequestedTools, Workspaces } from './ports.ts';

export type ReadyDeclaration = { status: 'ready'; name: string } | { status: 'refused'; reason: string };

export class DeclareAgentReady {
    private readonly workspaces: Workspaces;
    private readonly requestedTools: RequestedTools;
    private readonly evaluations: Evaluations;

    constructor(deps: { workspaces: Workspaces; requestedTools: RequestedTools; evaluations: Evaluations }) {
        this.workspaces = deps.workspaces;
        this.requestedTools = deps.requestedTools;
        this.evaluations = deps.evaluations;
    }

    async execute(name: string): Promise<ReadyDeclaration> {
        const invalid = invalidNameReason(name);
        if (invalid !== undefined) return { status: 'refused', reason: invalid };
        const draft = await this.workspaces.draftOf(name);
        if (draft === undefined)
            return { status: 'refused', reason: `aucun brouillon de l'agent « ${name} » : l'assistant doit d'abord en terminer la définition` };
        const { waitsFor } = awaitedBy(name, await this.requestedTools.list());
        if (waitsFor.length > 0) return { status: 'refused', reason: `l'agent « ${name} » attend ${waitedToolsText(waitsFor)}` };
        const failing = await this.evaluations.failingQuestionsOf(name);
        if (failing.length > 0) return { status: 'refused', reason: failingExamplesText(name, failing) };
        await this.workspaces.markReady(name, digestOf(draft));
        return { status: 'ready', name };
    }
}

const waitedToolsText = (tools: string[]): string =>
    tools.length === 1 ? `l'outil « ${tools[0]} »` : `les outils ${tools.map(tool => `« ${tool} »`).join(', ')}`;

// A new definition does not lift the refusal: only an evaluation where every example passes does.
const failingExamplesText = (name: string, questions: string[]): string =>
    `${questions.length === 1 ? "l'exemple" : 'les exemples'} ${questions.map(question => `« ${question} »`).join(', ')} de l'agent « ${name} » ${questions.length === 1 ? 'échoue' : 'échouent'} à sa dernière évaluation : corrigez la définition et évaluez-le de nouveau`;
