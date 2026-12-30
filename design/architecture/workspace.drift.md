# C4 drift — Factory API, Factory UI and Assistant

Date: 2026-12-30. Scope: factoryApi and its components (restApi, mcpToolsServer, validatedMcpCatalog, toolRequests,
definitionCheck, dockerAgentCli, agentPublication, agentStates, agentEvaluations, agentWorkspaces, appLinks,
agentBackups), factoryUi, assistant.

## Unmodelled
- Assistant → OpenTelemetry Collector (OTLP)
- Factory UI → Company's other apps (hyperlink)

## Decisions
- 0008 Factory UI without conversation, signed in through Keycloak: the ADR has the factory UI relay only reads, the
  ready declaration, the deletion and the tool request changes; the model has the factory UI back up agents and
  declare the git repositories
