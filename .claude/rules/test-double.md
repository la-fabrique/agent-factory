---
paths:
  - "packages/dev-llm-proxy/**"
  - "packages/dev-registry-llm-key/**"
  - "packages/dev-agent-deployer/**"
  - "packages/dev-git-host/**"
---

# Archétype test-double : mock piloté par scénarios

Un mock simule un système extérieur à la factory pour les scénarios de test : le LLM (API compatible Anthropic ou OpenAI), un serveur MCP, l'agent deployer ou le registre de clés LLM (contrats OpenAPI de `design/architecture/contracts/`).

## Règles

- Le comportement se décrit dans des données (`src/scenarios.ts`) ; le serveur se contente d'aiguiller vers le bon scénario.
- Un mock simule l'extérieur, jamais la factory : aucune logique de la factory (génération du YAML Docker Agent) n'y est recopiée.
- Il ne parle que le standard qu'il simule.
- Aucun package de production ne dépend d'un mock, et un mock ne se lance que pour les tests et le développement.
- Seules les règles communes s'appliquent (types, lint, taille) : pas d'organisation imposée.
