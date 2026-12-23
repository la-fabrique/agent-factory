import { deactivationReason, withdrawnToolsOf } from '../domain/withdrawn-tools.ts';
import type { AgentDeployer, AgentLock, DeclaredCompanyTools, PublicationRecords } from './ports.ts';

type Dependencies = { records: PublicationRecords; declared: DeclaredCompanyTools; deployer: AgentDeployer; lock: AgentLock };

/** The agents a round withdrew, and why each agent it could not withdraw is still published. */
export type DeactivationRound = { deactivated: string[]; failures: { name: string; reason: string }[] };

// The IT withdraws a company tool outside the factory: nothing else tells the factory that an agent lost one.
export class DeactivateAgents {
    private readonly deps: Dependencies;

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** Withdraws each published agent that uses a company tool the IT withdrew; one failure leaves the others to go on. */
    async execute(): Promise<DeactivationRound> {
        const round: DeactivationRound = { deactivated: [], failures: [] };
        const published = await this.deps.records.published();
        if (published.size === 0) return round;
        const declared = await this.deps.declared.names();
        for (const [name, tools] of published) {
            if (withdrawnToolsOf(tools, declared).length === 0) continue;
            try {
                if (await this.deps.lock.run(name, held => this.deactivateIfWithdrawn(name, declared, held))) round.deactivated.push(name);
            } catch (error) {
                round.failures.push({ name, reason: error instanceof Error ? error.message : String(error) });
            }
        }
        return round;
    }

    // Read again under the lock: the agent may have been republished without the tool, or deleted, since the round began.
    private async deactivateIfWithdrawn(name: string, declared: Set<string>, held: AbortSignal): Promise<boolean> {
        const tools = await this.deps.records.toolsOf(name);
        const withdrawn = tools === undefined ? [] : withdrawnToolsOf(tools, declared);
        if (withdrawn.length === 0) return false;
        await this.deactivate(name, deactivationReason(withdrawn), held);
        return true;
    }

    // The reason is kept last: an agent still running is checked again at the next round.
    private async deactivate(name: string, reason: string, held: AbortSignal): Promise<void> {
        held.throwIfAborted();
        await this.deps.deployer.withdraw(name);
        held.throwIfAborted();
        await this.deps.records.recordDeactivated(name, reason);
    }
}
