import type { Agent } from './agent-state.ts';

/**
 * What an agent asks of its creator: change it (a refused tool will never come), follow the tools it waits for, or
 * check a draft on its examples before declaring it ready, the draft of a published agent's new version included.
 */
export type ToDo = { agent: string; action: 'change' | 'follow'; tools: string[] } | { agent: string; action: 'check'; evaluation?: Agent['evaluation'] };

const ORDER: ToDo['action'][] = ['change', 'follow', 'check'];

// A blocked agent also waits, but only changing it helps.
function toDoFor(agent: Agent): ToDo | undefined {
    if (agent.blockedBy.length > 0) return { agent: agent.name, action: 'change', tools: agent.blockedBy };
    if (agent.waitsFor.length > 0) return { agent: agent.name, action: 'follow', tools: agent.waitsFor };
    if (agent.state !== 'draft' && agent.newVersion !== 'draft') return undefined;
    return { agent: agent.name, action: 'check', ...(agent.evaluation && { evaluation: agent.evaluation }) };
}

/** One line per agent that asks something, the most pressing first. */
export function toDoOf(agents: Agent[]): ToDo[] {
    return agents
        .map(toDoFor)
        .filter(item => item !== undefined)
        .sort((a, b) => ORDER.indexOf(a.action) - ORDER.indexOf(b.action));
}
