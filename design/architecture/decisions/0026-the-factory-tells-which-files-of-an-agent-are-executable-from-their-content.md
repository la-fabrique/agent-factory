---
status: accepted
date: 2026-12-30
elements: [agentWorkspaces, agentBackups, factoryDatabase, agentDeployer, agentEvaluator]
supersedes: null
superseded-by: null
---
# 0026. The factory tells which files of an agent are executable, from their content

## Context

[ADR 20](0020-the-agents-are-kept-in-postgresql-and-each-component-that-runs-one-creates-its-files.md) keeps a file of
an agent as a path and its bytes, and the contract of its views says that modes are not kept. Since
[ADR 24](0024-the-factory-loads-an-agent-itself-from-a-configured-git-repository-and-the-assistant-reads-none.md) Paul
loads an agent whose toolsets and skills run their own scripts. Once published, the deployer creates these files
without the right to run them, in a folder the agent cannot change: the agent fails at its first command.

```
repository                factory                    published agent
prepare.sh, executable ──▶ path, content ──deployer──▶ prepare.sh, not executable ──▶ Permission denied
```

A file enters a workspace by several ways: loaded from a repository, written by the assistant. A backup writes it back
to a repository.

## Options considered

- **Keep the mode of each file**, read from the repository at loading and given by the assistant when it writes:
  exact, but one more thing to store, a parameter on the assistant's tool, and a mode that changes without the content
  is outside the digest of a published version
  ([ADR 17](0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md)): a new
  digest, so a new version of the contract.
- **Deduce it from the content**: a file that starts with `#!` is executable. Nothing to store, the same answer
  whatever the way the file came, and the digest already covers it. A program without this first line is not
  recognised.
- **Leave it to the agents**: each definition calls its scripts through an interpreter (`bash prepare.sh`). Nothing to
  build, but an agent written outside the factory has to be changed before it is loaded.

## Decision

The factory deduces it: a file of an agent is executable when its content starts with `#!`, and only then. The mode a
file has in a repository is not read, and nobody sets it.

- The two views of `agent_files_v1` gain a column `executable`. A new column stays in version 1; the digests do not
  change.
- The agent deployer and the evaluator create a file with the right to run it when `executable` is true.
- A backup writes such a file as executable in the repository.

```
content starts with "#!" ──▶ executable = true ──┬─▶ agent deployer: file created executable
                                                 ├─▶ evaluator: file created executable
                                                 └─▶ backup: executable in the repository
```

## Consequences

- An agent loaded with its scripts runs them once published, without a change to its definition.
- A script the assistant writes is executable without a new parameter.
- A program without `#!` is not executable, and a text that starts with `#!` is: the mode of the repository is lost in
  both cases, and a backup shows the difference.
- The deployer and the evaluator have to read the new column: until they do, nothing changes for a running agent.
- The model does not change: the same components read the same views.
