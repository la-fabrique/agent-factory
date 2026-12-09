import { awaitedBy } from '../../tool-requests/index.ts';
import { type Agent, stateOf } from '../domain/agent-state.ts';
import type { AgentReadiness } from './agent-readiness.ts';
import type { Evaluations, PublishedAgents, RequestedTools, Workspaces } from './ports.ts';

type Dependencies = {
    workspaces: Workspaces;
    readiness: AgentReadiness;
    published: PublishedAgents;
    requestedTools: RequestedTools;
    evaluations: Evaluations;
};

export class ListAgents {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    async execute(): Promise<Agent[]> {
        const [kept, published, tools] = await Promise.all([
            this.deps.workspaces.names(),
            this.deps.published.listPublished(),
            this.deps.requestedTools.list()
        ]);
        const publishedNames = new Set(published.map(agent => agent.name));
        const names = [...new Set([...kept, ...publishedNames])].sort();
        return Promise.all(
            names.map(async name => {
                const evaluation = await this.deps.evaluations.markOf(name);
                return {
                    name,
                    state: stateOf(await this.deps.readiness.of(name), publishedNames.has(name)),
                    ...awaitedBy(name, tools),
                    ...(evaluation === undefined ? {} : { evaluation })
                };
            })
        );
    }
}
