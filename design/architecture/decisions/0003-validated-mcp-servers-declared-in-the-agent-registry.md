---
status: superseded
date: 2026-12-03
elements: [validatedMcpCatalog, definitionCheck, agentPublication, registryApi, validatedMcpServers]
supersedes: null
superseded-by: "0021"
---
# 0003. Validated MCP servers declared in the agent registry

## Context

A produced agent must use only the MCP servers the company has validated; declaring them is the company's job, the
factory only reads them. The platform runs an agent registry built on agentregistry, which has a native `MCPServer`
resource: a `remote` one describes a server the registry does not deploy, and an `Agent` names its servers in
`spec.mcpServers`.

## Options considered

- **A separate MCP registry**: a second system to deploy, secure and keep in sync, with no link between an agent and
  its servers.
- **`MCPServer` resources of the agent registry, read through its native API** (`GET /v0/mcpservers`): one registry
  for agents and tools, which knows which agent uses which server.
- **The same resources through agentregistry's MCP Registry v0.1 API**: the standard format, but read-only, off by
  default, and a second API next to the one the factory uses for agents.

## Decision

A validated MCP server is an `MCPServer` of the agent registry, a `remote` of type `streamable-http` with its URL;
other types are not offered. The factory reads them on each call, latest version only.

On publication, the `Agent` the factory declares names in `spec.mcpServers` the `MCPServer` of each MCP toolset of
the definition, found by its URL.

```
Admin ──apply MCPServer rh-documents (remote, streamable-http)──▶ agent registry
factory-api ──GET /v0/mcpservers──▶ agent registry
factory-api ──apply Agent support-rh, mcpServers: [rh-documents]──▶ agent registry
```

## Consequences

- The registry refuses an `Agent` that names an unknown `MCPServer`, and blocks a deployment whose server was removed.
- A definition carries URLs, the `Agent` carries names: publication maps each URL to its `MCPServer`.
- An MCP server does not know which agent calls it: the registry knows which servers an agent uses, the network
  does not enforce it ([R1](../README.md#accepted-risks)).
