---
status: superseded
date: 2026-12-12
elements: [agentEvaluator, evaluatorApi, agentEvaluations, dockerAgentCli, factoryDockerProxy, evaluatedAgent, vault, deployerApi]
supersedes: "0014"
superseded-by: "0027"
---
# 0024. An agent evaluator evaluates an agent behind its own contract

## Context

Since [ADR 14](0014-evaluations-run-with-docker-agent-eval-through-a-container-runtime-wrapper.md), the factory runs
`docker agent eval` itself, through its own Docker proxy. The agent under evaluation must now reach its company tools
with the access the IT entered, so that Paul's examples give the answers employees will get. The factory never handles
that access: only the deployer reads it in the vault, for a published agent
([ADR 19](0019-the-access-of-a-company-tool-is-kept-in-the-vault-and-given-to-the-agent-at-start.md)). The deployer
contract held a provisional `POST /runs` for evaluations, never built.

## Options considered

- **The factory keeps running the evaluations**: no new brick; but the factory would read the secrets of the company
  tools and keeps its Docker access.
- **The deployer runs them**: one brick reads the secrets and runs agents; but the deployer mixes running published
  agents with evaluating, and every deployer must also evaluate.
- **The deployer runs an agent in an evaluation stage, declared in the registry, and an evaluator calls it**:
  evaluating and running are apart; but Docker Agent's eval always starts the agent itself, so it could not be used,
  and the registry would hold agents that no one may use.
- **A dedicated evaluator, behind its own contract, free to run the agent itself**: evaluating is one brick and the
  factory only asks; but a second brick reads the secrets and holds access to the runtime.

## Decision

A dedicated agent evaluator, behind its own OpenAPI contract
([agent-evaluator.openapi.yaml](../contracts/agent-evaluator.openapi.yaml)). The factory asks to evaluate an agent on
examples (`POST /evaluations`: what a publication sends, without what the chat needs, plus the examples) and reads the
result of each example (`GET /evaluations/{id}`). How the agent runs is the evaluator's choice: it may run the agent
itself or deploy it somewhere; the factory never knows.

The first evaluator runs `docker agent eval` as ADR 14 described (wrapper as container runtime, hardened container
per example, the factory's former Docker proxy), and:

1. reads the access of the agent's company tools in the vault, with the deployer's read rights, and gives it to each
   example's container;
2. judges the answers with the fixed evaluation key
   ([ADR 16](0016-one-fixed-llm-key-for-evaluations.md)), now held by the evaluator instead of the factory.

An agent under evaluation is not declared in the agent registry and gets no inbound token. `POST /runs` leaves the
deployer contract: the deployer runs only published agents.

```
factory-api ──POST /evaluations {conges, tools: [leave-balances], examples}──▶ evaluator
evaluator ──reads leave-balances: PAYROLL_KEY_RO──▶ vault
evaluator ──one hardened container per example──▶ Docker proxy ──▶ evaluated agent ──▶ payroll
factory-api ◀──GET /evaluations/{id}: done, which examples pass────────────── evaluator
```

## Consequences

- The factory loses its Docker access and never reads a company tool's access.
- An agent under evaluation reaches the real company tools, with the same access as once published.
- Two bricks read the secrets of the company tools and hold access to the runtime: the deployer and the evaluator.
- Changing how evaluations run (a staging deployment, another runtime) is installing another evaluator.
- The model shows the evaluator as its own system; the factory's Docker Agent CLI only checks definitions.
