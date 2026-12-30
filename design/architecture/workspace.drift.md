# C4 drift — Factory API, Factory UI and Assistant

Date: 2026-12-30. Scope: factoryApi and its components (restApi, mcpToolsServer, validatedMcpCatalog, toolRequests,
definitionCheck, dockerAgentCli, agentPublication, agentStates, agentEvaluations, agentWorkspaces, appLinks,
agentBackups), factoryUi, assistant.

## Unmodelled
- Assistant → OpenTelemetry Collector (OTLP)
- Factory UI → Company's other apps (hyperlink)
