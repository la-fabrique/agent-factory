// Only the company validates a tool, by declaring it with its endpoint: the factory never moves a tool to 'validated'.
export type ToolState = 'requested' | 'being-built' | 'refused' | 'validated';

export type RequestState = Exclude<ToolState, 'validated'>;

/** A tool agents wait for, under the name it keeps once validated. */
export type RequestedTool = {
    name: string;
    title?: string;
    description: string;
    state: ToolState;
    /** The agents waiting for it; the company's declaration of the validated tool does not keep them. */
    neededBy: string[];
};

/** What the factory lets anyone do with the tool. */
export type Offers = { description: boolean; states: RequestState[] };

export type ToolChange = { description: string } | { state: RequestState };

export type ChangeOutcome = { status: 'changed'; tool: RequestedTool } | { status: 'refused'; reason: string };

// Being built goes back to requested only through a refusal: the person building it says they gave up.
const NEXT_STATES: Record<ToolState, RequestState[]> = {
    requested: ['being-built', 'refused'],
    'being-built': ['refused'],
    refused: ['requested'],
    validated: []
};

// The registry's resource name, and a name the assistant agrees on with Paul.
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

export const isValidToolName = (name: string): boolean => NAME.test(name);

export const TOOL_NAME_RULE = 'minuscules, chiffres et tirets, 63 caractères au plus, sans tiret au début';

export const isRequestState = (state: unknown): state is RequestState => state === 'requested' || state === 'being-built' || state === 'refused';

export const offersOf = (tool: RequestedTool): Offers => ({ description: tool.state !== 'validated', states: NEXT_STATES[tool.state] });

export function changed(tool: RequestedTool, change: ToolChange): ChangeOutcome {
    if (tool.state === 'validated') return { status: 'refused', reason: `l'outil « ${tool.name} » est validé : ce n'est plus une demande` };
    if ('description' in change) {
        const description = change.description.trim();
        if (description === '') return { status: 'refused', reason: 'la description ne peut pas être vide' };
        return { status: 'changed', tool: { ...tool, description } };
    }
    if (!NEXT_STATES[tool.state].includes(change.state)) {
        return { status: 'refused', reason: `l'outil « ${tool.name} » ne peut pas passer de « ${tool.state} » à « ${change.state} »` };
    }
    return { status: 'changed', tool: { ...tool, state: change.state } };
}

/** The tool asked for one more agent; a tool already requested keeps its state and description. */
export function requestedFor(
    existing: RequestedTool | undefined,
    request: { name: string; title?: string; description: string; agent: string }
): RequestedTool {
    if (existing === undefined) {
        const { name, title, description, agent } = request;
        return { name, ...(title === undefined ? {} : { title }), description, state: 'requested', neededBy: [agent] };
    }
    return existing.neededBy.includes(request.agent) ? existing : { ...existing, neededBy: [...existing.neededBy, request.agent] };
}

/** The tool no longer needed by a deleted agent: it stays requested, even when no agent needs it any more. */
export const withoutAgent = (tool: RequestedTool, agent: string): RequestedTool => ({
    ...tool,
    neededBy: tool.neededBy.filter(needing => needing !== agent)
});

/** The tools the agent waits for, and among them those refused, which block it. */
export function awaitedBy(agent: string, tools: RequestedTool[]): { waitsFor: string[]; blockedBy: string[] } {
    const awaited = tools.filter(tool => tool.state !== 'validated' && tool.neededBy.includes(agent));
    return { waitsFor: awaited.map(tool => tool.name), blockedBy: awaited.filter(tool => tool.state === 'refused').map(tool => tool.name) };
}
