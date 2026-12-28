# C4 drift — Assistant, Factory API

Date: 2026-12-28. Scope: assistant, factoryApi and its components (restApi, mcpToolsServer, validatedMcpCatalog,
toolRequests, definitionCheck, dockerAgentCli, agentPublication, agentStates, agentEvaluations, agentWorkspaces,
appLinks), factoryDatabase.

## Decisions
- 0004 A definition is checked before it is saved: the ADR keeps the workspaces on a volume, the model in PostgreSQL
- 0005 In progress, draft, ready, published: the ADR keeps the ready mark as a file, the model in PostgreSQL
- 0014 The factory deactivates a published agent: the ADR keeps the reason on the volume, the model in PostgreSQL
- 0017 Published agents run a frozen version: the ADR keeps the versions on the volume, the model in PostgreSQL
