# dev-llm-proxy

Stand-in for the LLM, for tests and development only. It speaks Anthropic's Messages API (`POST /v1/messages`) and
accepts a call only with an `x-api-key` declared in the LLM key registry for the requested model
([`design/architecture/contracts/llm-key-registry.openapi.yaml`](../../design/architecture/contracts/llm-key-registry.openapi.yaml)),
or with the fixed key `FIXED_API_KEY`. An accepted call gets the reply of the active scenario, or, when
`UPSTREAM_URL` and `UPSTREAM_API_KEY` are set, is relayed to that Anthropic-compatible API with that key
(`compose.real-llm.yml`).

Proxy-only routes, outside the API: `GET /health` and `PUT /scenario` (`{ "name": "<scenario>" }`, see `src/scenarios.ts`).
