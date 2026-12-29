---
status: accepted
date: 2026-12-29
elements: [agentBackups, factoryUi, factoryDatabase, agentWorkspaces, vault, gitRepositories, platformAdmin]
supersedes: null
superseded-by: null
---
# 0023. The factory backs up an agent to a configured git repository through a git host port

## Context

Paul wants a copy of his agent outside the factory: its workspace, on a branch of a git repository of the company,
with a pull request he can read (epic "Back up an agent to a repository").

[ADR 22](0022-the-assistant-reads-a-git-repository-through-a-company-tool-and-loads-the-agent-in-one-call.md) has the
assistant read a repository to load an agent, and keeps the factory away from repositories: it would read any address
Paul gives from inside the company's network. That path does not fit a backup:

- the files would go through the model, which may change them: a copy that may differ is not a backup;
- writing needs an access, which an agent creator never sees.

Here the address never comes from Paul: a person who maintains the platform configures the repositories.

## Options considered

Who writes to the repository:

1. **The assistant, with the git company tool**, as for loading. + One path for git. − The files go through the
   model; the git tool gets a write access every agent of a team could use.
2. **The factory API, with code of its own behind a port.** + Byte for byte, no model; one adapter per kind of git
   host. − The factory reaches a system outside the platform, and opening a pull request uses the host's own API,
   not a standard.

Where a repository is declared:

- **A `CompanyTool` of the agent registry.** + Nothing new. − A company tool is a toolset given to produced agents:
  the repository would be offered to agents, or read as a requested tool, and the IT would declare it.
- **A kind of its own in the agent registry.** + Same gesture as a company tool. − Another product has to carry a
  resource only the factory reads.
- **The configuration of the factory**, read at start. + Nothing to build. − No role is checked, and a change needs
  a restart.
- **The factory itself**, in its database, behind the role `platform-admin`. + The role is checked, and nothing
  leaves the product that uses it. − One more page and one more table.

## Decision

Option 2, and the repositories declared in the factory.

- **Port.** The factory API backs up through one port to the git hosts, with three operations: find the folder that
  holds an agent, write a folder on a branch, open a pull request for that branch. Each kind of host is one adapter;
  the first is GitHub, over its REST API. No model is involved.
- **Repositories.** A `platform-admin` declares each backup repository in the factory: a name agent creators read,
  the kind of host and the address. The factory keeps them in its database. With none, the factory UI does not offer
  the backup and the factory API refuses it.
- **Access.** The `platform-admin` enters the access of each repository in the vault, in a mount of its own, at the
  repository's name. The factory API reads its value when it backs up; it never returns it.
- **Folder.** The factory keeps nothing about past backups. It looks in the repository for the folder that holds the
  agent's definition, the file named after the agent, on the default branch and on the agent's backup branch. Found,
  the backup goes there; otherwise to the folder Paul confirmed.
- **Branch.** `backup/<agent>`, started from the default branch. A backup adds one commit that makes the folder equal
  to the workspace, and never rewrites the branch.

```
platform admin ──declares hr-agents: GitHub, address──▶ factory-ui ──▶ factory-api ──▶ factory database
platform admin ──enters the access of hr-agents──▶ vault

Paul ──"Back up support-rh"──▶ factory-ui ──▶ factory-api
                                                 ├──reads the workspace──▶ factory database
                                                 ├──reads the access of hr-agents──▶ vault
                                                 └──git host port──▶ GitHub adapter ──https──▶ hr-agents
                                                      finds support-rh.yaml, commits on backup/support-rh,
                                                      opens the pull request, returns its link
```

The rest of ADR 22 is unchanged: the assistant still loads an agent through the git company tool, and the factory
reaches no address an agent creator gives.

## Consequences

- A backup is the workspace as the factory keeps it: the same bytes, whatever the assistant does.
- The factory API now reads a value in the vault, where it only read which values exist, and reaches a system outside
  the platform: its container needs the network path to the git hosts.
- `platform-admin` gets a first right of its own in the factory.
- Another git host is another adapter; a host without pull requests cannot fulfil the port as it is.
- Opening a pull request goes through GitHub's API, an exception to "external systems through standards only", kept
  behind the port.
- Loading back a backup goes through ADR 22, which reads public repositories only
  ([P21](../README.md#open-points)).
- The tests need a git host that answers like GitHub inside the stack ([P23](../README.md#open-points)).
- The model has to show the platform admin configuring the backup repositories and entering their access, and the
  factory API reading the access in the vault and writing to the git repositories.
