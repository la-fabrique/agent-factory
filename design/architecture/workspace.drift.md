# Écarts C4 — Agent Deployer, publication, registre

Date : 2026-12-11. Périmètre : agentDeployer, deployerApi, agentPublication, registryApi.

## Non modélisé
- registryApi → dockerProxy (API Docker)
- registryApi → vault (KV API)
- registryApi → llmKeyRegistry (management API)

## Diffère
- agentPublication → registryApi : le code déclare et supprime Agent et Deployment, le modèle ne fait que lire

## À faire
- Docker deployer : pas de code
- deployerApi → dockerProxy (API Docker)
- deployerApi → registryApi (agentregistry API)
- deployerApi → vault (KV API)
- deployerApi → llmKeyRegistry (management API)
- deployerApi → keycloak (OIDC)
- agentPublication → deployerApi (deployer contract)
