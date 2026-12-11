# Écarts C4 — Factory UI, Factory API et volume des workspaces

Date : 2026-12-11. Périmètre : factoryUi, factoryApi (restApi, mcpToolsServer, validatedMcpCatalog, toolRequests, definitionCheck, dockerAgentCli, agentPublication, agentStates, agentEvaluations, agentWorkspaces), workspaceVolume.

## Non modélisé
- agentPublication → agentWorkspaces (lit le brouillon prêt et son empreinte)
- dockerAgentCli → agentWorkspaces (importe la structure des workspaces)
- dockerAgentCli → workspaceVolume (fichiers : définition et exemples lus directement dans le volume)

## Décisions
- 0003 Validated MCP servers declared in the agent registry : l'ADR fait appliquer l'`Agent` et ses `mcpServers` au registre par la factory, le modèle montre la publication qui lit seulement le registre et déploie via le deployer
- 0015 The agent registry requires a Keycloak token : l'ADR montre factory-api qui applique `Agent` et `Deployment` au registre, le modèle montre la Factory API qui ne fait que lire les agents du registre
- 0016 Publication groups listed in the factory configuration : l'ADR fait écrire les groupes par la factory dans l'annotation de l'`Agent` du registre, le modèle montre la publication qui lit seulement le registre
