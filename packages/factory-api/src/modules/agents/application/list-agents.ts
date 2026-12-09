import { type Agent, stateOf } from '../domain/agent-state.ts';
import type { AgentReadiness } from './agent-readiness.ts';
import type { PublishedAgents, Workspaces } from './ports.ts';

type Dependencies = { workspaces: Workspaces; readiness: AgentReadiness; published: PublishedAgents };

export class ListAgents {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    async execute(): Promise<Agent[]> {
        const [kept, published] = await Promise.all([this.deps.workspaces.names(), this.deps.published.listPublished()]);
        const publishedNames = new Set(published.map(agent => agent.name));
        const names = [...new Set([...kept, ...publishedNames])].sort();
        return Promise.all(names.map(async name => ({ name, state: stateOf(await this.deps.readiness.of(name), publishedNames.has(name)) })));
    }
}
