# C4 drift — Factory API

Date: 2026-12-17. Scope: factoryApi and its components (restApi, mcpToolsServer, validatedMcpCatalog, toolRequests,
definitionCheck, dockerAgentCli, agentPublication, agentStates, agentEvaluations, agentWorkspaces).

## Unmodelled
- Agent evaluations → Publication (the agent's LLM access and usable company tools)
- Agent evaluations → Definition check (reads the YAML definition)
- Publication → Agent workspaces volume (files: `.published/` records, bypassing Agent workspaces)

## To do
- Docker Agent CLI → Agent workspaces (workspace layout)
- Docker Agent CLI → Agent workspaces volume (files)
