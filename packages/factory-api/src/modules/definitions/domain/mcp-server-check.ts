import type { McpServerSource, McpToolset } from './mcp-toolsets.ts';

// Allowlist: only a remote server whose URL is in the catalog passes. Each refusal says why, so the assistant can fix
// the definition.
export function findUnvalidatedMcpServers(toolsets: McpToolset[], validatedUrls: ReadonlySet<string>): string[] {
    return toolsets
        .filter(({ source }) => !(source.kind === 'remote' && validatedUrls.has(source.url)))
        .map(({ declaredIn, source }) => `${declaredIn} : ${describe(source)}`);
}

function describe(source: McpServerSource): string {
    switch (source.kind) {
        case 'remote':
            return `le serveur MCP ${source.url} n'est pas validé`;
        case 'command':
            return `un serveur MCP local (« ${source.command} ») n'est pas validé : seuls les serveurs distants du catalogue le sont`;
        case 'docker-catalog':
            return `le serveur MCP « ${source.ref} » du Docker MCP Catalog n'est pas validé`;
        case 'unknown-ref':
            return `la référence MCP « ${source.ref} » ne désigne aucun serveur distant de la section mcps`;
        case 'several-sources':
            return 'un toolset mcp qui combine plusieurs sources (remote, command, ref) ne peut pas être validé';
        case 'unreadable':
            return 'un toolset mcp sans serveur distant lisible (remote.url) ne peut pas être validé';
    }
}
