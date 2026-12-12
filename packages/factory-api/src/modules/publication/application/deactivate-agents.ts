import type { CompanyToolCatalog } from '../../catalog/index.ts';
import { deactivationReason, withdrawnToolsOf } from '../domain/withdrawn-tools.ts';
import type { AgentDeployer, PublicationRecords, ReadyMarks } from './ports.ts';

type Dependencies = { records: PublicationRecords; catalog: CompanyToolCatalog; deployer: AgentDeployer; readyMarks: ReadyMarks };

// The IT withdraws a company tool outside the factory: nothing else tells the factory that an agent lost one.
export class DeactivateAgents {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** Withdraws each published agent that uses a company tool the IT withdrew; gives back their names. */
    async execute(): Promise<string[]> {
        const published = await this.deps.records.published();
        if (published.size === 0) return [];
        const prepared = new Set((await this.deps.catalog.list()).map(tool => tool.name));
        const deactivated: string[] = [];
        for (const [name, tools] of published) {
            const withdrawn = withdrawnToolsOf(tools, prepared);
            if (withdrawn.length === 0) continue;
            await this.deactivate(name, deactivationReason(withdrawn));
            deactivated.push(name);
        }
        return deactivated;
    }

    // The reason is kept last: an agent still running is checked again at the next round.
    private async deactivate(name: string, reason: string): Promise<void> {
        await this.deps.deployer.withdraw(name);
        await this.deps.readyMarks.erase(name);
        await this.deps.records.recordDeactivated(name, reason);
    }
}
