import { type CompanyTool, type CompanyToolCatalog, checkToolsets } from '../../catalog/index.ts';
import { extractToolsets } from '../../definitions/index.ts';
import type { AgentLock, AgentOwners, LastDefinitions, PublicationRecords, PublishedAgents } from './ports.ts';

/** The agents whose company tools were recorded, and those whose definition the factory does not have. */
export type TrackingRound = { tracked: string[]; unknown: string[] };

type Dependencies = {
    published: PublishedAgents;
    owners: AgentOwners;
    definitions: LastDefinitions;
    catalog: CompanyToolCatalog;
    records: PublicationRecords;
    lock: AgentLock;
};

// An agent published before the factory kept the company tools of each publication has no record: without one, the
// withdrawal of its tool would go unnoticed.
export class TrackPublishedAgents {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** Records the company tools of each agent the factory published and keeps nothing of; an agent without a
     * readable definition is only named. */
    async execute(): Promise<TrackingRound> {
        const round: TrackingRound = { tracked: [], unknown: [] };
        let catalog: CompanyTool[] | undefined;
        for (const { name } of await this.deps.published.listPublished()) {
            if (await this.deps.records.isKept(name)) continue;
            if ((await this.deps.owners.ownerOf(name)) !== 'factory') continue;
            catalog ??= await this.deps.catalog.list();
            const prepared = catalog;
            const outcome = await this.deps.lock.run(name, held => this.track(name, prepared, held));
            if (outcome !== 'kept') round[outcome].push(name);
        }
        return round;
    }

    // A tool the IT already withdrew matches none and is left out: the factory cannot name it any more.
    private async track(name: string, prepared: CompanyTool[], held: AbortSignal): Promise<'kept' | 'tracked' | 'unknown'> {
        if (await this.deps.records.isKept(name)) return 'kept';
        const definition = await this.deps.definitions.of(name);
        if (definition === undefined) return 'unknown';
        const { used } = checkToolsets(extractToolsets(definition), prepared);
        held.throwIfAborted();
        await this.deps.records.recordPublished(
            name,
            used.map(tool => ({ name: tool.name, title: tool.title }))
        );
        return 'tracked';
    }
}
