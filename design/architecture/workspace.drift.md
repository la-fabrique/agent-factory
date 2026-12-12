# Drift C4 — évaluateur d'agents, Factory API, proxy Docker de l'évaluateur, agent évalué

Date : 2026-12-12. Périmètre : evaluatorApi, factoryApi (et ses composants), factoryDockerProxy, evaluatedAgent.

## Non modélisé
- Agent evaluations → LLM (API Anthropic, juge de l'eval)
- Agent evaluations → Docker Agent CLI (wrapper `bin` comme container runtime de l'eval)
- Docker Agent CLI → Evaluator Docker proxy (API Docker)
- Agent evaluations → Agent workspaces volume (fichiers : définition et exemples)
- Publication → Agent workspaces volume (fichiers : enregistrements `.published/`)

## Diffère
- Docker Agent CLI : le code (`bin`) contient aussi le wrapper docker CLI de l'eval, le modèle dit `docker agent run --dry-run` seul

## À faire
- Docker Agent evaluator : aucun code
- Agent evaluations → Docker Agent evaluator (HTTP/JSON, contrat de l'évaluateur)
- Docker Agent evaluator → Evaluator Docker proxy (API Docker)
- Docker Agent evaluator → Agent workspaces volume (fichiers, lecture seule)
- Docker Agent CLI → Agent workspaces (layout d'un workspace)
- Docker Agent CLI → Agent workspaces volume (fichiers)

## Décisions
- 0016 One fixed LLM key for evaluations : l'ADR donne la clé d'évaluation à la factory, qui juge ; le modèle fait juger l'évaluateur et n'a plus de lien factory → LLM
