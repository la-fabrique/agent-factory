---
status: accepted
date: 2026-12-12
elements: [mcpToolsServer, toolRequests, validatedMcpCatalog]
supersedes: null
superseded-by: null
---
# 0023. A tool request under the name of another team's tool is refused as a taken name

## Context

A requested tool and a company tool share one name space: CompanyTool resources of the agent registry
([ADR 12](0012-a-requested-company-tool-is-a-companytool-without-a-toolset.md)). `request_tool` refused any name of a
prepared tool with "already validated". Julie, in `sales`, would learn that a tool "leave-balances" exists, although
[ADR 21](0021-the-factory-api-and-the-assistant-s-tools-require-the-person-s-keycloak-token.md) shows her only the
company tools of her teams.

## Options considered

- **Ask the catalog, through a port of the tool requests**: one source for the teams of a company tool; adds a link
  from the tool requests to the catalog.
- **Read the teams annotation in the tool requests' own adapter**: no new link, but a second reading of the same
  annotation in the package.

## Decision

`request_tool` passes the creator's teams to the tool requests. Under the name of a prepared tool, the tool requests
ask the catalog whether it is prepared for one of these teams:

- yes: refused, the tool is already validated and only needs adding to the definition;
- no: refused, the name is taken, with nothing about the tool, its title or its teams.

```
Julie [sales] ──request_tool leave-balances──▶ factory-api ──prepared for sales? no──▶ "name taken"
Paul [human-resources] ──request_tool leave-balances──▶ factory-api ──yes──▶ "already validated"
```

## Consequences

- The assistant chooses another name and asks again; nothing is written in the registry.
- A creator trying names one by one can still tell that a name is used: the name space is shared, only the tool
  itself (title, description, teams) stays hidden.
- The model shows the tool requests asking the catalog.
