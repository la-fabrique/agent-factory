# C4 drift — Assistant, Factory API, Factory UI

Date: 2026-12-19. Scope: assistant, factoryApi and its components (restApi, mcpToolsServer, validatedMcpCatalog,
toolRequests, definitionCheck, dockerAgentCli, agentPublication, agentStates, agentEvaluations, agentWorkspaces),
factoryUi.

## Decisions
- 0006 Published agents run through an agent deployer: the ADR mounts the agent's workspace read-only, the model
  shows the published agent reading its published version
