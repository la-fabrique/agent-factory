import { asValidatedMcpServer, type CompanyTool, isOfferedTo, type ValidatedMcpServer } from '../domain/company-tool.ts';
import type { CompanyToolCatalog } from './ports.ts';

export class ListCompanyTools {
    private readonly catalog: CompanyToolCatalog;

    constructor(catalog: CompanyToolCatalog) {
        this.catalog = catalog;
    }

    /** Every tool the IT prepared, whatever the team. */
    all(): Promise<CompanyTool[]> {
        return this.catalog.list();
    }

    /** The tools the IT prepared for one of these teams. */
    async ofTeams(teams: string[]): Promise<CompanyTool[]> {
        return (await this.catalog.list()).filter(tool => isOfferedTo(tool, teams));
    }

    /** The prepared tools that are MCP servers, as the assistant writes them in a definition. */
    async validatedMcpServers(): Promise<ValidatedMcpServer[]> {
        return (await this.catalog.list()).flatMap(tool => asValidatedMcpServer(tool) ?? []);
    }
}
