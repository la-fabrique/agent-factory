---
status: accepted
date: 2026-12-03
elements: [definitionCheck, dockerAgentCli, agentWorkspaces, factoryDatabase]
supersedes: null
superseded-by: null
---
# 0004. A definition is checked before it is saved, one workspace per agent

## Context

A definition must follow the company rules and must load in Docker Agent before Paul sees it as valid. Loading it
(`docker agent run --dry-run`) can start a `command:` MCP server or pull an OCI sub-agent: the rules must be checked
first. A published agent must read its own files only.

The assistant builds an agent over several steps and writes what it understood at each one (the need, the
instructions, examples) before any definition exists. Paul reads these files in the factory. Where they are stored is
not settled: a disk today, maybe object storage later.

## Options considered

- **Dry-run only**: Docker Agent's own validation, but it runs what the definition asks before the rules are checked.
- **Rules first, then the dry-run**: nothing outside the rules is ever started.
- **Storage in a database**: versions and queries, but the files have to be copied out for the agent to run them.
- **One workspace per agent, behind a storage port**: the definition is one file among the others; the first adapter
  is a Docker volume, which the agent's container mounts as is.
- **A fixed set of files known by the factory**: more control, but each change of the assistant's method changes the
  factory.

## Decision

Each agent is a workspace, a folder named after the agent, behind a storage port of the factory API (first adapter: a
Docker volume).

- **Name**: a slug the assistant proposes and Paul confirms when the agent is started. The factory normalizes it
  (accents, case, spaces: "Congés RH" becomes `conges-rh`), checks it against `^[a-z0-9][a-z0-9-]{0,62}$`, and refuses a
  name already taken, with a free one suggested (`support-rh-2`). The name never changes.
- **Files**: the assistant writes any relative path in its agent's workspace; a path leaving it (`..`, absolute) is
  refused. The factory does not know which files a step writes: the assistant's skills do. Docker Agent's own names
  (`AGENTS.md`, `.agents/skills/`) are kept so that the published agent loads them.
- **Definition**: `<name>/<name>.yaml` is written only by `submit_agent_definition`, which checks, in order:
  1. each toolset that carries access (type, address, headers, environment, command) is a company tool of the
     creator's teams ([ADR 3](0003-a-company-tool-is-a-companytool-resource-of-the-agent-registry.md)); a toolset
     that carries none is open to every agent;
  2. each sub-agent (`sub_agents`, `handoffs`) is an agent of the same file;
  3. `docker agent run --dry-run` loads the definition.

  An accepted definition is saved; a refusal returns its reasons and changes nothing.

```
start_agent("Congés RH")             ──▶ conges-rh/                       (or: name taken, try conges-rh-2)
write_workspace_file("need.md")      ──▶ conges-rh/need.md
write_workspace_file("conges-rh.yaml") ─▶ refused: submit the definition to have it checked
submit_agent_definition(yaml)        ──▶ rules ──▶ dry-run ──▶ conges-rh/conges-rh.yaml
```

## Consequences

- Each published agent mounts only its published version, read-only; what it needs at run time (`AGENTS.md`,
  skills) ships with its definition.
- Moving to another storage changes one adapter, not the rules.
- A new Docker Agent rule is enforced as soon as the factory's image carries it.
- The workspace keeps no history: the last file written replaces the previous one; only published versions are kept
  ([ADR 20](0020-the-agents-are-kept-in-postgresql-and-each-component-that-runs-one-creates-its-files.md)).
- Data a published agent produces for a task is not in its workspace: it needs its own place.
