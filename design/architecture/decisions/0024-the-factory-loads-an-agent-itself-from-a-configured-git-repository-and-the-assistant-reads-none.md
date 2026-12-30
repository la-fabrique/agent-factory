---
status: accepted
date: 2026-12-30
elements: [agentBackups, factoryUi, restApi, mcpToolsServer, definitionCheck, agentWorkspaces, vault, gitRepositories, assistant]
supersedes: "0022"
superseded-by: null
---
# 0024. The factory loads an agent itself from a configured git repository, and the assistant reads none

## Context

[ADR 22](0022-the-assistant-reads-a-git-repository-through-a-company-tool-and-loads-the-agent-in-one-call.md) has the
assistant read the repository Paul names, through a company tool for git, and hand the agent to the factory in one
call. It kept the factory away from repositories for one reason: the factory would read any address Paul gives from
inside the company's network.

Since then, [ADR 23](0023-the-factory-backs-up-an-agent-to-a-configured-git-repository-through-a-git-host-port.md)
gave the factory repositories a platform admin declares, their access in the vault and a port to the git hosts. An
agent is now loaded from these repositories, from the factory: the address no longer comes from Paul.

## Options considered

1. **The assistant, with a company tool for git**, as in ADR 22. + The IT chooses the server and can withdraw it.
   − A company tool is prepared for the agents of a team: nothing gives one to the assistant; the files go through
   the model, which may change them and limits their size; no private repository.
2. **The assistant, with a git program in its image called by a fixed command.** + Nothing to prepare; the command
   refuses an address that is not https. − The files still go through the model; the assistant's container goes out
   to any https address; no private repository.
3. **The factory API, through the git host port of the backups.** + Byte for byte, no model; the repositories and
   their access are those the platform admin declared, private ones included; one path for git, in and out. − Paul
   loads only from a declared repository; the factory writes a workspace the assistant did not write.

## Decision

Option 3. Paul loads an agent from the factory UI, never by asking the assistant.

- **Repositories.** The ones a platform admin declared for the backups, with the same access in the vault: no second
  list. With none, the factory UI does not offer to load and the factory API refuses it.
- **Port.** The git host port gets one more operation: read the text files of a folder on a branch, and the names of
  the files it leaves out. The adapter that writes a backup reads too: the GitHub one, over GitHub's REST API. The
  factory API runs no git program and speaks no git protocol.
- **Loading.** Paul chooses the repository, gives the folder of the agent and, if he wants, the branch. The factory
  API reads the folder, checks the agent as any other and keeps all of it as a draft, or nothing, and returns why. It
  does not keep where the agent comes from.
- **Assistant.** It reads no repository: no company tool for git, no git program in its image. The factory API serves
  it no tool that takes a whole agent.

```
Paul ──"Load agents/support-rh from hr-agents"──▶ factory-ui ──▶ factory-api
                                                                      │
          ┌───────────────────────────────────────────────────────────┘
          ├──reads the access of hr-agents──▶ vault
          ├──git host port──▶ GitHub adapter ──https──▶ hr-agents
          │     returns the text files of the folder
          ├──checks the definition
          └──every check passes: draft "support-rh"; else nothing
```

The rest of ADR 22 is unchanged: the assistant has one `mcp` toolset, the factory's; the factory API serves the tools that start an agent, write a file of its workspace, submit its definition, declare it ready and
publish it; a refusal returns its reason to the assistant, which fixes and submits again. Only the factory API saves.

## Consequences

- A loaded agent is what the repository holds, the same bytes: the limit on its size no longer comes from a model.
- A private repository can be loaded, with the access the platform admin entered; Paul never sees it.
- A repository nobody declared cannot be loaded, public or not: Paul asks a platform admin to declare it.
- The factory still reaches no address an agent creator gives.
- The workspace has a second writer: the loading, in the factory API, beside the assistant's tools.
- The access entered for a repository now serves to read it too.
- Loading works only from a kind of git host that has an adapter: GitHub, for now.
- [ADR 4](0004-definition-checked-before-it-is-saved.md) says the definition is written only by
  `submit_agent_definition`, and [ADR 8](0008-factory-ui-without-conversation.md) that the factory UI relays only reads,
  the ready declaration, the deletion and the changes to a requested tool, and that only the assistant writes a
  workspace: read this decision instead for a loaded agent. Its definition passes the same checks.
- ADR 23 says the assistant loads an agent through a git company tool, and that loading reads public repositories
  only: read this decision instead. Its own decision does not change.
- The model shows the factory API reading the git repositories to load an agent, and the assistant reaching none.
