import type { CompanyTool } from '../domain/company-tool.ts';

// The company tools are those the IT prepares in the agent registry: a tool still requested is not one.
export interface CompanyToolCatalog {
    list(): Promise<CompanyTool[]>;
}
