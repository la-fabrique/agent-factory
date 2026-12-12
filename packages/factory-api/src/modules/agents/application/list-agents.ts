import { awaitedBy } from '../../tool-requests/index.ts';
import { type Agent, type AgentState, stateOf } from '../domain/agent-state.ts';
import type { AgentReadiness } from './agent-readiness.ts';
import type { Deactivations, Evaluations, PublishedAgents, RequestedTools, Workspaces } from './ports.ts';

type Dependencies = {
    workspaces: Workspaces;
    readiness: AgentReadiness;
    published: PublishedAgents;
    requestedTools: RequestedTools;
    evaluations: Evaluations;
    deactivations: Deactivations;
};

export class ListAgents {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** All the agents, or only those in the given state. */
    async execute(filter: { state?: AgentState } = {}): Promise<Agent[]> {
        const [kept, published, tools] = await Promise.all([
            this.deps.workspaces.names(),
            this.deps.published.listPublished(),
            this.deps.requestedTools.list()
        ]);
        const publishedNames = new Set(published.map(agent => agent.name));
        const names = [...new Set([...kept, ...publishedNames])].sort();
        const agents = await Promise.all(
            names.map(async name => {
                const [evaluation, deactivation] = await Promise.all([this.deps.evaluations.markOf(name), this.deps.deactivations.reasonOf(name)]);
                return {
                    name,
                    state: stateOf(await this.deps.readiness.of(name), publishedNames.has(name)),
                    ...awaitedBy(name, tools),
                    ...(evaluation === undefined ? {} : { evaluation }),
                    ...(deactivation === undefined ? {} : { deactivation })
                };
            })
        );
        return filter.state === undefined ? agents : agents.filter(agent => agent.state === filter.state);
    }
}
