---
status: accepted
date: 2026-12-17
elements: [assistant, mcpToolsServer, restApi, agentEvaluations, agentWorkspaces, evaluatorUi, evaluatorApi, evaluationsVolume, evaluatorRunner]
supersedes: ["0002", "0015", "0024"]
superseded-by: null
---
# 0027. An optional evaluator keeps the examples and gives the factory its result

## Context

Evaluation is one of the platform's tools, next to the assistant, the factory and the deployment, and a company may
install the platform without it. Until now, the factory kept the examples and reports beside the workspaces
([ADR 15](0015-examples-and-reports-kept-beside-the-workspace.md)), served the assistant's only MCP tools, evaluation
ones included ([ADR 2](0002-the-assistant-acts-only-through-factory-mcp-tools.md)), and called an agent evaluator
behind its contract ([ADR 24](0024-an-agent-evaluator-evaluates-an-agent-behind-its-own-contract.md)). The factory
could not work without an evaluator, and Paul could only read the last evaluation of an agent, in the factory.

## Options considered

- **The current evaluator grows an API, a UI and the examples**: one service to run; but how an agent runs is no
  longer replaceable without replacing the examples and their history too.
- **An evaluator API in front of a replaceable runner**: the examples and their history stay when the way agents run
  changes; but one more service.
- **The factory starts an evaluation and sends the agent to the evaluator**: the factory alone checks the rules; but
  the evaluator UI must go through the factory to start one, and the factory depends on the evaluator.
- **The evaluator reads the agent from the factory, and the factory asks the evaluator whether an agent passes**: the
  factory alone checks the rules; but each depends on the other.
- **The evaluator reads the agent from the factory and gives it the result**: the factory alone checks the rules and
  never calls the evaluator; but the factory is not told when the evaluator's data must go.

## Decision

The evaluator is an optional system of three containers:

- `evaluator-ui`: where Paul browses the examples and evaluations of his agents;
- `evaluator-api`: keeps the examples and reports in its own volume, serves the assistant's evaluation MCP tools, and
  has the agent evaluated by the runner;
- `evaluator-runner`: the former agent evaluator, renamed, behind the same evaluator contract
  ([agent-evaluator.openapi.yaml](../contracts/agent-evaluator.openapi.yaml)), now called by `evaluator-api`.

Only the evaluator depends on the factory. `evaluator-api` reads from the factory the agent to evaluate (its uid, its
definition and digest, its company tools still allowed to the creator's teams), or why it may not be evaluated; it
then gives the factory the result (the digest evaluated, which examples pass). Both calls carry the token of the
person who asked for the evaluation, relayed as the assistant relays it to the factory: the factory still accepts
only a person's token and reads their teams from it. The factory keeps the last result,
tells whether it is out of date, and never calls the evaluator. Any evaluator that honours this factory contract can
replace this one.

The factory gives each agent a uid at creation, never reused. `evaluator-api` keeps its data under this uid, never the
name, and drops the data of an agent the factory no longer knows.

The assistant acts only through MCP tools: those of the factory to start, write, check, declare ready and publish an
agent, and, when an evaluator is installed, those of `evaluator-api` to record examples and have the agent evaluated.

```
evaluator-ui ──▶ evaluator-api ──1. reads agent "conges" to evaluate──▶ factory-api
assistant ─MCP─▶      │        ──2. gives the result: 4 of 5 pass─────▶ (keeps the result)
                      ▼ POST /evaluations
               evaluator-runner ──▶ hardened container per example
```

Without an evaluator, the factory receives no result: an agent can be declared ready and published without an
evaluation. With one, an agent whose last evaluation fails still cannot be declared ready, even once a new
definition makes it out of date.

## Consequences

- The factory works without an evaluator, and never stores an example nor reads a report.
- Paul browses the history of his evaluations in `evaluator-ui`, not in the factory.
- A deleted agent leaves its examples in `evaluator-api` until it reads the agent again and the factory no longer
  knows it; a name taken again by another agent never brings them back.
- The factory exposes a contract for evaluators, to write beside the deployer and runner contracts.
- The assistant reaches two MCP servers; without an evaluator it has no evaluation tool.
- The model shows the evaluator as three containers calling the factory, and no relation from the factory to it.
