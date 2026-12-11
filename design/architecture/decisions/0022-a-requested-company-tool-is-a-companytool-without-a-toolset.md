---
status: accepted
date: 2026-12-11
elements: [toolRequests, validatedMcpCatalog, mcpToolsServer, restApi, agentStates, registryApi]
supersedes: "0012"
superseded-by: null
---
# 0022. A requested company tool is a `CompanyTool` without a toolset

## Context

Since [ADR 12](0012-a-requested-tool-is-an-mcp-server-without-url.md), a requested tool is an `MCPServer` without a
URL, told apart by a state label; it relies on the registry accepting an empty `spec.source`. Company tools become
`CompanyTool` resources ([ADR 21](0021-a-company-tool-is-a-companytool-resource-of-the-agent-registry.md)), a kind our
package adds to the registry and validates itself.

## Options considered

1. **The `CompanyTool` itself, without a toolset, with a state label.** + One resource from the request to the
   prepared company tool, under the same name; our kind checks the state and requires a description; no reliance on an
   empty `spec.source`. − The requests already recorded as `MCPServer` are to move.
2. **Requests stay `MCPServer`, prepared company tools are `CompanyTool`.** + No change to the requests. − Two kinds
   for one company tool: preparing it deletes a resource and creates another.

## Decision

Option 1. A requested company tool is a `CompanyTool` with no `spec.toolset`, and:

- `spec.title` and `spec.description`: what the company tool must do;
- the label `la-fabrique.github.io/tool-state`: `requested`, `being-built` or `refused`;
- the annotation `la-fabrique.github.io/needed-by`: the names of the agents waiting for it, comma-separated.

The factory writes these resources, never a toolset. The IT prepares the company tool by applying the same
`CompanyTool` with its toolset and its groups, without the state label.

## Consequences

- An agent waits, is blocked and stops waiting as before; only the kind of the resource changes.
- The IT sees the waiting requests in the factory; nothing tells it of a new one yet.
- A request names no team: the IT chooses the groups when it prepares the company tool.
- The model has to show the factory writing requested company tools as `CompanyTool` resources.
