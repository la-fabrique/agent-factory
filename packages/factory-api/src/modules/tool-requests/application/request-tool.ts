import { isValidToolName, requestedFor, TOOL_NAME_RULE } from '../domain/requested-tool.ts';
import type { ReadyMarks, ToolRegistry } from './ports.ts';

export type ToolRequest = { name: string; title?: string; description: string; agent: string };

/** neededBy: every agent waiting for the tool, so that one already requested shows who asked for it first. */
export type RequestOutcome = { status: 'requested'; name: string; agent: string; neededBy: string[] } | { status: 'refused'; reason: string };

type Dependencies = { registry: ToolRegistry; readyMarks: ReadyMarks; isValidAgentName: (name: string) => boolean };

/** Records that the agent waits for the tool; the agent can no longer be ready without it. */
export class RequestTool {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    async execute(request: ToolRequest): Promise<RequestOutcome> {
        const invalid = this.invalidReason(request);
        if (invalid !== undefined) return { status: 'refused', reason: invalid };
        const existing = await this.deps.registry.find(request.name);
        if (existing?.state === 'validated') {
            return { status: 'refused', reason: `l'outil « ${request.name} » est déjà validé : il suffit de l'ajouter à la définition` };
        }
        const requested = requestedFor(existing, request);
        await this.deps.registry.save(requested);
        await this.deps.readyMarks.erase(request.agent);
        return { status: 'requested', name: request.name, agent: request.agent, neededBy: requested.neededBy };
    }

    private invalidReason({ name, description, agent }: ToolRequest): string | undefined {
        if (!isValidToolName(name)) return `nom d'outil invalide « ${name} » : ${TOOL_NAME_RULE}`;
        if (!this.deps.isValidAgentName(agent)) return `nom d'agent invalide « ${agent} »`;
        if (description.trim() === '') return "la description doit dire ce que l'outil doit faire";
        return undefined;
    }
}
