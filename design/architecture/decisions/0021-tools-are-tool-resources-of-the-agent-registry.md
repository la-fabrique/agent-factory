---
status: proposed
date: 2026-12-11
elements: [validatedMcpCatalog, definitionCheck, agentPublication, registryApi, validatedMcpServers]
supersedes: "0003"
superseded-by: null
---
# 0021. Tools are `Tool` resources of the agent registry

## Context

Since [ADR 3](0003-validated-mcp-servers-declared-in-the-agent-registry.md), a tool is a validated MCP server: an
`MCPServer` of the agent registry, a remote with its URL, shown to every creator. Three needs no longer fit:

- A tool is wider than an MCP server: any Docker Agent toolset an autonomous agent can use (an API, an OpenAPI
  description, an MCP server, a command-line program), see
  [Docker Agent capabilities](../explorations/docker-agent-capabilities.md).
- The IT prepares each tool for some teams: Paul, of the HR team, builds with "Leave balances", never with "Payroll
  data", kept for the payroll managers.
- A tool needs access (a key, an address) that neither the creator nor the assistant ever handles.

An `MCPServer` only describes a remote server or a package, and every signed-in user reads all of them. The registry
lets a program built on it add a kind of resource (`RegisterKind`); its integration test applies such a resource
through `POST /v0/apply`.

## Options considered

1. **A `Tool` kind added to the agent registry by our package.** + One registry for agents and tools, with its
   versions, its apply API and the group annotation it already filters agents by; the IT declares a tool by applying
   a file. − Go code in our registry package; an `Agent` cannot name a `Tool`, so the registry no longer knows by
   itself which agent uses which tool.
2. **`MCPServer` stretched with annotations.** + No new kind. − A resource called MCP server that holds an API or a
   command-line program; its validation requires a remote or a package.
3. **Tools kept by the factory.** + The factory already checks definitions. − A store and a write API to build, in
   the brick the assistant acts through.
4. **Tools kept whole in the vault.** + One place for the IT. − A toolset pasted in a vault field, checked by no
   one; the vault becomes a catalogue.
5. **A product of the market**, such as an MCP gateway. − MCP only; its own users and teams next to Keycloak.

## Decision

Option 1. A tool is a `Tool` of the agent registry:

- `metadata.name`: its stable identifier; `spec.title` and `spec.description`: what the creator and the assistant
  read;
- `spec.toolset`: one Docker Agent toolset, of any type, which names each value it needs as `${env.NAME}`;
- the annotation `la-fabrique.github.io/groups`: the teams that may build an agent with it. They do not limit who
  uses the published agent.

A validated MCP server is a `Tool` whose toolset is of type `mcp`: the factory no longer reads `MCPServer`.

A variable name belongs to one tool only; the registry refuses a `Tool` that names a variable of another one.

An agent is linked to its tools by its definition alone. The assistant copies the tool's toolset into the
definition. The factory finds the tool back by the fields that carry access (type, address, headers, environment,
command) and leaves the others (`tools`, `instruction`) to the assistant. A toolset that carries access and matches
no tool of the creator's teams is refused; a toolset that carries none stays open to every agent.

```
IT ──apply Tool leave-balances (groups: human-resources, toolset: api, ${env.PAYROLL_KEY_RO})──▶ agent registry
factory-api ──reads the Tool resources──▶ agent registry
definition of Paul's agent: toolset api, ${env.PAYROLL_KEY_RO} ──▶ factory-api: tool leave-balances, Paul's team
```

## Consequences

- The catalogue, the definition check and the publication move from `MCPServer` to `Tool`; the epics written on
  validated MCP servers are rewritten on tools with teams.
- Two tools of the same software have the same address and differ by their variables: the address alone no longer
  links a toolset to its tool.
- Which agents use a tool is computed by the factory from the definitions, not read from the registry.
- To confirm on the pinned registry: the database table of an added kind, and our access filters on it.
- A tool does not know which agent calls it ([R1](../README.md#accepted-risks)), as before.
- The model has to show the IT declaring tools in the agent registry, and the factory reading `Tool` resources.
