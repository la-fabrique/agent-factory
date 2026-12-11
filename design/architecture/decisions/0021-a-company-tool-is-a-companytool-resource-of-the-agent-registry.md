---
status: accepted
date: 2026-12-11
elements: [validatedMcpCatalog, definitionCheck, agentPublication, registryApi, validatedMcpServers]
supersedes: "0003"
superseded-by: null
---
# 0021. A company tool is a `CompanyTool` resource of the agent registry

## Context

Since [ADR 3](0003-validated-mcp-servers-declared-in-the-agent-registry.md), what a creator gives his agent is a
validated MCP server: an `MCPServer` of the agent registry, a remote with its URL, shown to every creator. Three needs
no longer fit:

- A company tool is wider than an MCP server: any Docker Agent toolset an autonomous agent can use (an API, an OpenAPI
  description, an MCP server, a command-line program), see [Docker Agent
  capabilities](../explorations/docker-agent-capabilities.md).
- The IT prepares each company tool for some teams: Paul, of the HR team, builds with "Leave balances", never with
  "Payroll data", kept for the payroll managers.
- A company tool needs access (a key, an address) that neither the creator nor the assistant ever handles.

An `MCPServer` only describes a remote server or a package, and every signed-in user reads all of them. The registry
lets a program built on it add a kind of resource (`RegisterKind`); its integration test applies such a resource
through `POST /v0/apply`.

## Options considered

1. **A `CompanyTool` kind added to the agent registry by our package.** + One registry for agents and company tools,
   with its versions, its apply API and the group annotation it already filters agents by; the IT declares a company
   tool by applying a file. − Go code in our registry package; an `Agent` cannot name a `CompanyTool`, so the registry
   no longer knows by itself which agent uses which company tool.
2. **`MCPServer` stretched with annotations.** + No new kind. − A resource called MCP server that holds an API or a
   command-line program; its validation requires a remote or a package.
3. **Company tools kept by the factory.** + The factory already checks definitions. − A store and a write API to
   build, in the brick the assistant acts through.
4. **Company tools kept whole in the vault.** + One place for the IT. − A toolset pasted in a vault field, checked by
   no one; the vault becomes a catalogue.
5. **A product of the market**, such as an MCP gateway. − MCP only; its own users and teams next to Keycloak.

## Decision

Option 1. A company tool is a `CompanyTool` of the agent registry:

- `metadata.name`: its stable identifier; `spec.title` and `spec.description`: what the creator and the assistant
  read;
- `spec.toolset`: one Docker Agent toolset, of any type, which names each value it needs as `${env.NAME}`;
- the annotation `la-fabrique.github.io/groups`: the teams that may build an agent with it. They do not limit who uses
  the published agent.

A validated MCP server is a `CompanyTool` whose toolset is of type `mcp`: the factory no longer reads `MCPServer`.

A variable name belongs to one company tool only; the registry refuses a `CompanyTool` that names a variable of
another one.

An agent is linked to its company tools by its definition alone. The assistant copies the company tool's toolset into
the definition. The factory finds the company tool back by the fields that carry access (type, address, headers,
environment, command) and leaves the others (`tools`, `instruction`) to the assistant. A toolset that carries access
and matches no company tool of the creator's teams is refused; a toolset that carries none stays open to every agent.

```
IT ──apply CompanyTool leave-balances──▶ agent registry
     groups: human-resources · toolset: api, ${env.PAYROLL_KEY_RO}
factory-api ──reads the CompanyTool resources──▶ agent registry
Paul's definition: toolset api, ${env.PAYROLL_KEY_RO} ──▶ factory-api: leave-balances, a tool of his team
```

## Consequences

- The catalogue, the definition check and the publication move from `MCPServer` to `CompanyTool`; the epics written on
  validated MCP servers are rewritten on company tools with teams.
- Two company tools of the same software have the same address and differ by their variables: the address alone no
  longer links a toolset to its company tool.
- Which agents use a company tool is computed by the factory from the definitions, not read from the registry.
- To confirm on the pinned registry: the database table of an added kind, and our access filters on it
  ([H4](../README.md#hypotheses-to-confirm)).
- A company tool does not know which agent calls it ([R1](../README.md#accepted-risks)), as before.
- The model has to show the IT declaring company tools in the agent registry, and the factory reading `CompanyTool`
  resources.
