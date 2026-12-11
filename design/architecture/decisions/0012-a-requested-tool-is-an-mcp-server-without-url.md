---
status: superseded
date: 2026-12-08
elements: [toolRequests, validatedMcpCatalog, mcpToolsServer, restApi, agentStates, registryApi]
supersedes: null
superseded-by: "0022"
---
# 0012. A requested tool is an MCP server without a URL

## Context

When no validated MCP server serves an agent's need, the assistant writes a tool request with Paul and sends it to
the factory. Anyone moves the request along (requested, being built, refused, requested again); the tool is built
outside the platform and validated by the company once it has a real MCP endpoint. Until then, the agents that need
it wait, and are blocked if it is refused.

The agent registry already holds the validated MCP servers ([ADR 3](0003-validated-mcp-servers-declared-in-the-agent-registry.md)).
Its `MCPServer` has no lifecycle field and no publish flag: a resource exists or is deleted. Its validation requires
`spec.source` or `spec.remote`, and a `remote` requires a URL; but an empty `spec.source` (no package) is accepted.
Labels are indexed and filter the list (`?labels=k=v`); annotations are free-form and returned, not filtered.
Checked on the development registry: an `MCPServer` with `spec.source: {}`, a label and an annotation is accepted and
read back; applying it again with a `streamable-http` remote turns it into a validated server and drops its labels;
an empty spec is refused.

## Options considered

1. **The `MCPServer` itself, without a URL, with a state label.** + One resource from the request to the validated
   tool, under the same name; no code in the registry; the catalogue already leaves it out (no URL). − Relies on the
   registry accepting an empty `spec.source`, which is not a documented rule; the label value is not checked by the
   registry.
2. **A new resource kind `MCPServerRequest` in the registry**, through its custom kinds. + A checked state and a
   required description. − New Go code in the registry fork; two resources for one tool, kept in step by hand.
3. **Requests kept by the factory.** − A second store for what is a tool; the company does not see requests where it
   declares its tools.

## Decision

Option 1. A requested tool is an `MCPServer` of the agent registry with:

- `spec.source: {}` (no URL yet), `spec.title` and `spec.description`: what the tool must do;
- the label `la-fabrique.github.io/tool-state`: `requested`, `being-built` or `refused`;
- the annotation `la-fabrique.github.io/needed-by`: the names of the agents waiting for it, comma-separated.

The factory writes these resources: the assistant creates a request through a factory MCP tool, and the factory UI
changes the description and the state. The company validates the tool by applying the same `MCPServer` with a
`streamable-http` remote and its URL, without the state label. A validated MCP server stays what ADR 3 says: a
`remote` of type `streamable-http` with its URL, and no state label.

```
assistant ──request_tool donnees-paie──▶ factory-api ──apply MCPServer donnees-paie
                                                         source: {}, tool-state=requested──▶ agent registry
factory-ui ──change state──▶ factory-api ──apply (read, change, write)──────────────────────▶ agent registry
Company ──apply MCPServer donnees-paie, remote streamable-http + URL───────────────────────▶ agent registry
factory-api ──GET /v0/mcpservers──▶ requested (label) · validated (URL, no label)
```

## Consequences

- The factory no longer only reads the registry: it writes requested tools, and never a remote URL.
- Applying replaces the whole resource: the factory reads, changes and writes back, so that the description, the
  state and the waiting agents are not lost.
- An agent waits while a tool in its `needed-by` has a state label, and is blocked when that state is `refused`. The
  agent's state is unchanged ([ADR 5](0005-in-progress-draft-ready-published.md)); waiting is a mark next to it.
- Recording a request erases the ready mark of the agent that needs the tool: once the tool is validated, Paul
  declares the agent ready again. A waiting agent cannot be declared ready.
- The catalogue leaves out any `MCPServer` with a state label, even with a URL.
- A registry upgrade that refuses an empty `spec.source` breaks requests: the registry version stays pinned, and a
  scenario creating a request runs against the real registry.
- The model has to show the factory writing requested tools to the agent registry.
