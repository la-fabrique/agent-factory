import { type ChangeOutcome, changed, type Offers, offersOf, type RequestedTool, type ToolChange } from '../domain/requested-tool.ts';
import type { ToolRegistry } from './ports.ts';

export type OpenedTool = { tool: RequestedTool; offers: Offers };

/** What anyone does with the requested tools in the factory: see them, make one more precise, say where it stands. */
export class FollowToolRequests {
    private readonly registry: ToolRegistry;

    constructor(registry: ToolRegistry) {
        this.registry = registry;
    }

    list(): Promise<RequestedTool[]> {
        return this.registry.listRequested();
    }

    /** The requests, each with what can be done with it. */
    async browse(): Promise<OpenedTool[]> {
        return (await this.registry.listRequested()).map(tool => ({ tool, offers: offersOf(tool) }));
    }

    async open(name: string): Promise<OpenedTool | undefined> {
        const tool = await this.registry.find(name);
        return tool === undefined ? undefined : { tool, offers: offersOf(tool) };
    }

    async change(name: string, change: ToolChange): Promise<ChangeOutcome | undefined> {
        const tool = await this.registry.find(name);
        if (tool === undefined) return undefined;
        const outcome = changed(tool, change);
        if (outcome.status === 'changed') await this.registry.save(outcome.tool);
        return outcome;
    }
}
