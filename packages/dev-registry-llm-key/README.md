# dev-registry-llm-key

Simulated LLM key registry, for tests and development only.

Contract: [`design/architecture/contracts/llm-key-registry.openapi.yaml`](../../design/architecture/contracts/llm-key-registry.openapi.yaml). The mock follows this file; a route missing from it is added only with the contract.

Mock-only routes, outside the contract: `GET /health` and `PUT /scenario` (`{ "name": "dev" | "read-only" | "unreachable" }`).
