---
status: superseded
date: 2026-12-09
elements: [agentWorkspaces, workspaceVolume, mcpToolsServer]
supersedes: null
superseded-by: "0027"
---
# 0015. Examples and reports kept beside the workspace, never published

## Context

The factory evaluates Paul's agent on his examples with Docker Agent's `eval`
([ADR 14](0014-evaluations-run-with-docker-agent-eval-through-a-container-runtime-wrapper.md)): each example is a case file, each run writes a JSON
report. Neither is tied to the agent by its YAML. A published agent mounts its whole workspace folder read-only, and
it has the `filesystem` and `shell` tools: an example kept in the workspace would let the agent read what its answer
must say, during the evaluation and once published.

## Options considered

- **Inside the workspace (`evals/`)**: no new storage, and Paul reads the files like the others; but the evaluated and
  the published agent can read the expected answers.
- **An `evaluations` volume, with a summary in a `factory-db` database**: storage apart from the published one; but a
  second volume and a database to run, back up and clean up when an agent is deleted, which a few dozen agents do not
  need.
- **Beside the workspace, in the same volume**: one storage and one deletion, kept out of the published agent's mount,
  as the ready marks already are.

## Decision

Beside the workspace, in the same volume. Each agent's examples and reports live in `.evaluations/<agent>/`:
`cases/` holds one case per example in Docker Agent's `eval` format, `results/` the reports of its runs. Only
dedicated assistant MCP tools write examples, the factory writing the case files; the workspace file tool does not
reach them. An evaluation records the digests of the definition and examples it ran on: when they differ from the
current ones, it is out of date, as a ready mark is. Deleting an agent deletes its evaluations.

## Consequences

- A published or evaluated agent cannot read its examples: its mount stops at its own workspace folder.
- Paul reads his examples and results through the factory, which reads them from the workspaces.
- The case format follows Docker Agent's: a change of that format changes what the factory writes.
- Comparing evaluations across many agents or versions would need a database
  ([H1](../README.md#hypotheses-to-confirm)).
