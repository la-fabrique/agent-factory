// An MCP server the company allows produced agents to use. `name` is the agent registry's resource name, `url` the
// address a definition gives: publication maps the one to the other.
export type ValidatedMcpServer = {
    name: string;
    title?: string;
    description?: string;
    url: string;
};
