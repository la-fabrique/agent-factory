---
status: accepted
date: 2026-12-30
elements: [agentPublication, agentDeployer]
supersedes: null
superseded-by: null
---
# 0027. The factory names to the deployer the programs every agent may count on

## Context

Since [ADR 24](0024-the-factory-loads-an-agent-itself-from-a-configured-git-repository-and-the-assistant-reads-none.md)
Paul loads an agent whose scripts and skills call programs such as `git`, `gh` or `python3`. The agent deployer now
gives a fixed set of them and takes, in its contract, the programs an agent needs (`needs.programs`): it refuses an
agent that needs one it does not give, when the agent is published. It checks nothing when the factory names none.

A Docker Agent definition has no field that says which programs an agent calls.

## Options considered

- **Deduce them from the first line of each program** (`#!/usr/bin/env python3`): nothing to enter, but the programs a
  script calls inside are not seen.
- **Paul declares them in the factory**: exact, but a screen, something more to keep and to back up.
- **Always the same set**: nothing to enter and nothing to keep; an agent that calls no program is refused with the
  others by a deployer that lacks one of the set.

## Decision

The factory names the same set for every agent it publishes: `bash`, `curl`, `gh`, `git`, `jq`, `node`, `npm` and
`python3`, the set the agent deployer gives.

```
factory ──PUT support-rh, needs.programs: [bash, curl, gh, git, jq, node, npm, python3]──▶ deployer
                                                    gives them all ──▶ the agent starts
                                                    lacks gh       ──▶ refused, the publication fails with the reason
```

The set is outside the revision of a deployment: naming it replaces no agent that already runs.

## Consequences

- An agent is refused when it is published, never when a person uses it, by a deployer that lacks a program of the set.
- Such a deployer refuses every agent, even one that calls no program.
- The set is written in the factory and in the agent deployer: changing it takes a change in both.
- An agent that calls a program outside the set is still accepted, and fails when it runs.
- The model does not change: the publication already calls the agent deployer.
