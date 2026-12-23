---
status: accepted
date: 2026-12-23
elements: [agentWorkspaces, agentPublication, factoryDatabase, agentDeployer, agentEvaluator, producedAgent]
supersedes: null
superseded-by: null
---
# 0020. The agents are kept in PostgreSQL, and each component that runs one creates its files

## Context

[ADR 4](0004-definition-checked-before-it-is-saved.md) and
[ADR 17](0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md) keep the
workspaces, their published versions and what the factory knows of each agent as files of one volume, which the
deployer and the evaluator mount. One action changes several of these files, and nothing makes the changes succeed or
fail together. Deleting an agent is six steps: a factory that stops in the middle leaves the agent half deleted. The
lock that keeps two actions on one agent apart lives in memory, so a single factory API may run.

ADR 4 set the database aside because Docker Agent runs from files: something has to copy them out.

## Options considered

Where the agents are kept:

- **The volume**: nothing to copy, but no transaction, and a folder layout shared by three products.
- **A PostgreSQL database**: transactions and locks across several factories; the files have to be created before an
  agent runs.

Who creates the files:

- **The factory, on a volume**: the deployer and the evaluator do not change, but the volume stays shared and can
  differ from the database.
- **Each component that runs an agent**: no shared volume; the deployer and the evaluator read the database.

What they read:

- **The tables**: nothing to add, but every change of the factory's storage can break the two others.
- **Views, in a schema that carries their version**: one more layer; the factory changes its tables freely.
- **A route of the factory API**: no access to the database, but one more route to protect and large files through it.

## Decision

The factory keeps the agents in its own PostgreSQL database, and is the only one that writes in it. The rest of ADR 4
(one workspace per agent, the checks before a definition is saved) and of ADR 17 (a frozen version named after its
files, an agent deployer per runtime) is unchanged: only the place changes.

- An action that changes several things of an agent is one transaction. A deletion keeps all of the agent or none of it.
- The database holds the locks: two actions on one agent run one after the other, whichever factory runs them.
- The deployer reads the published version it is asked to run, the evaluator the draft it evaluates, and each creates
  the files where its containers need them.
- They read two views of the schema `agent_files_v1`, each with its own role, which reads its own view only. The
  contract is [agent-files.v1.sql](../contracts/agent-files.v1.sql), and the factory's tests check that its views keep
  it. A new view or column stays in version 1. Anything else is a new schema, `agent_files_v2`, served beside the first
  until both readers have moved.

```
factory-api ──writes──▶ private tables
                             │
                 schema agent_files_v1
                 ├─ published_version_files ◀──reads── agent deployer ──files──▶ support-rh, published
                 └─ draft_files             ◀──reads── evaluator ───────files──▶ support-rh, evaluated
```

## Consequences

- Closes the question of where the workspaces are kept.
- The factory needs a database, and whoever installs the platform creates one role for each reader.
- The deployer and the evaluator need the database to start an agent, never while it runs.
- A transaction covers the factory's own writes only: publishing still undoes a deployment it could not record.
- The agents kept on a volume are not taken over: an installation starts from an empty database.
- The versions stay until their agent is deleted: the database grows with each one, as the volume did.
- One OCI artifact per version ([H3](../README.md#hypotheses-to-confirm)) stays possible: it would replace the first
  view.
- The model shows the database, written by the agent workspaces and read by the deployer and the evaluator, and the
  published agent no longer reads the factory's storage.
