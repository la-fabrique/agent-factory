# dev-agent-deployer

Simulated agent deployer, for the scenarios only: it runs no agent. It declares each agent the factory publishes in the
agent registry, where nothing answers at its address, and withdraws it.

Contract: [`design/architecture/contracts/agent-deployer.openapi.yaml`](../../design/architecture/contracts/agent-deployer.openapi.yaml),
read from `CONTRACT_FILE`. A request that breaks it, a field it does not know included, is refused (422), and the
mock's own statuses are checked against it.

Mock-only routes, outside the contract: `GET /health`, `PUT /scenario` (`{ "name": "dev" | "agents-do-not-start" }`) and
`GET /requests` (the deployments the factory asked for since the last `PUT /scenario`).
