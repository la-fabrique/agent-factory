import { withoutAgent } from '../domain/requested-tool.ts';
import type { ToolRegistry } from './ports.ts';

// Without it, an agent started again under the deleted agent's name would wait for tools it never asked for.
export class ForgetDeletedAgent {
    private readonly registry: ToolRegistry;

    constructor(registry: ToolRegistry) {
        this.registry = registry;
    }

    async execute(agent: string): Promise<void> {
        const needed = (await this.registry.listRequested()).filter(tool => tool.neededBy.includes(agent));
        for (const tool of needed) await this.registry.save(withoutAgent(tool, agent));
    }
}
