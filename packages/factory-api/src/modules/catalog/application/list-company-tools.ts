import { asPreparedTool, type CompanyTool, isOfferedTo, type PreparedTool } from '../domain/company-tool.ts';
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

    /** The tools prepared for one of these teams, with the toolset the assistant copies into a definition. */
    async preparedTools(teams: string[]): Promise<PreparedTool[]> {
        return (await this.ofTeams(teams)).map(asPreparedTool);
    }
}
