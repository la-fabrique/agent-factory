import type { ValidatedMcpServer } from '../domain/validated-mcp-server.ts';
import type { ValidatedMcpCatalog } from './ports.ts';

export class ListValidatedMcpServers {
    private readonly catalog: ValidatedMcpCatalog;

    constructor(catalog: ValidatedMcpCatalog) {
        this.catalog = catalog;
    }

    execute(): Promise<ValidatedMcpServer[]> {
        return this.catalog.list();
    }
}
