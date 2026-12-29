# C4 drift — Factory API

Date: 2026-12-29. Scope: factoryApi and its components (restApi, mcpToolsServer, validatedMcpCatalog, toolRequests,
definitionCheck, dockerAgentCli, agentPublication, agentStates, agentEvaluations, agentWorkspaces, appLinks,
agentBackups), factoryDatabase.

## To do
- Agent backups: no code
- Agent backups → Git repositories (HTTPS, GitHub REST API)
- Agent backups → Vault (HTTP/JSON, KV API)
- Factory REST API → Agent backups
- Agent backups → Agent workspaces
- Agent backups → Factory database (SQL)

## Decisions
- 0004 A definition is checked before it is saved: the ADR keeps the workspaces on a volume, the model in PostgreSQL
- 0014 The factory deactivates a published agent: the ADR keeps the reason on the volume, the model in PostgreSQL
- 0017 Published agents run a frozen version: the ADR keeps the versions on the volume, the model in PostgreSQL
