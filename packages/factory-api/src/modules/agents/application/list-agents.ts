import { digestOf } from '../../../shared/digest.ts';
import { awaitedBy } from '../../tool-requests/index.ts';
import { type Agent, type AgentState, newVersionOf, stateOf } from '../domain/agent-state.ts';
import type { AgentReadiness } from './agent-readiness.ts';
import type { Deactivations, Evaluations, PublishedAgents, PublishedVersions, RequestedTools, Workspaces } from './ports.ts';

type Dependencies = {
    workspaces: Workspaces;
    readiness: AgentReadiness;
    published: PublishedAgents;
    requestedTools: RequestedTools;
    evaluations: Evaluations;
    deactivations: Deactivations;
    publishedVersions: PublishedVersions;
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
        const keptNames = new Set(kept);
        const publishedNames = new Set(published.map(agent => agent.name));
        const names = [...new Set([...keptNames, ...publishedNames])].sort();
        const agents = await Promise.all(
            names.map(async name => {
                const isPublished = publishedNames.has(name);
                const [uid, evaluation, deactivation, newVersion] = await Promise.all([
                    // Reading a uid may write a missing one: a full or read-only volume must not hide every agent.
                    keptNames.has(name) ? this.deps.workspaces.uidOf(name).catch(() => undefined) : undefined,
                    this.deps.evaluations.markOf(name),
                    this.deps.deactivations.reasonOf(name),
                    isPublished && keptNames.has(name) ? this.newVersionOf(name) : undefined
                ]);
                return {
                    name,
                    ...(uid === undefined ? {} : { uid }),
                    state: stateOf(await this.deps.readiness.of(name), isPublished),
                    hasWorkspace: keptNames.has(name),
                    ...awaitedBy(name, tools),
                    ...(evaluation === undefined ? {} : { evaluation }),
                    ...(deactivation === undefined ? {} : { deactivation }),
                    ...(newVersion === undefined ? {} : { newVersion })
                };
            })
        );
        return filter.state === undefined ? agents : agents.filter(agent => agent.state === filter.state);
    }

    // A workspace named after an agent the factory did not publish is not a new version of it: it will never replace it.
    private async newVersionOf(name: string) {
        if (!(await this.deps.publishedVersions.isOurs(name))) return undefined;
        const [draft, ready, published] = await Promise.all([
            this.deps.workspaces.draftOf(name),
            this.deps.workspaces.readyDigestOf(name),
            this.deps.publishedVersions.digestOf(name)
        ]);
        return newVersionOf({ draft: draft === undefined ? undefined : digestOf(draft), ready, published });
    }
}
