# C4 drift — Factory UI, Factory API, Agent registry

Scope: Factory UI, Factory API and its components (Factory REST API, Assistant MCP tools, Validated MCP servers access, Tool requests, Definition check, Docker Agent CLI, Publication, Agent states, Agent workspaces), Agent registry.

## Decisions
- 0010 Factory UI without conversation, signed in through Keycloak: the ADR has the factory UI relay the deletion of an agent to the factory API; the model's Factory UI → Factory REST API relationship covers only reads, the ready declaration and request updates
