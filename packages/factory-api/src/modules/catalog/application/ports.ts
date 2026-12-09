import type { ValidatedMcpServer } from '../domain/validated-mcp-server.ts';

// The validated servers are those the company declares in the agent registry.
export interface ValidatedMcpCatalog {
    list(): Promise<ValidatedMcpServer[]>;
}
