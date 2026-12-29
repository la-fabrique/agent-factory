---
status: accepted
date: 2026-12-29
elements: [assistant, mcpToolsServer, factoryApi, agentWorkspaces, validatedMcpServers, gitRepositories]
supersedes: "0002"
superseded-by: null
---
# 0022. The assistant reads a git repository through a company tool and loads the agent in one call

## Context

[ADR 2](0002-the-assistant-acts-only-through-factory-mcp-tools.md) gives the assistant one `mcp` toolset only, the
factory's, and has it write an agent step by step: start it, write its files one by one, submit its definition.

Paul now keeps agents in a git repository, one folder each, and asks the assistant to load one. Two things of ADR 2 no
longer fit:

- something has to read the repository, and the factory's tools do not;
- written step by step, an agent whose definition is refused stays in the factory as a started agent, while a loaded
  agent must be kept whole or not at all.

A system outside the platform is reached through a standard only: for a tool, an MCP server chosen in the MCP registry.

## Options considered

Who reads the repository:

1. **The factory API**, which copies the files itself. + The files never go through the model. − The factory writes a
   workspace the assistant did not write, and reads any address it is given from inside the company's network.
2. **The assistant, with a git program in its image and its native `shell` tool.** + Nothing to prepare. − A program
   and an outgoing network access nobody validated, in the container that holds the person's token.
3. **The assistant, with the native `fetch` tool of Docker Agent.** + Native. − Reads one public page at a time, not a
   branch or a folder of a repository.
4. **The assistant, with a company tool for git**, an MCP server the IT prepares. + The same path as every other
   system the agents reach; the IT chooses the server and can withdraw it. − A company tool is prepared for the
   agents of a team, not for the assistant: how the assistant receives it is still to decide.

How the loaded agent enters the factory:

- **The tools of ADR 2, one call per file.** + No new tool. − A refused definition leaves a started agent behind.
- **One tool that takes the name, the definition and all the other files.** + All or nothing, in one transaction.
  − Every file goes through one call: its size has to be limited.

## Decision

Option 4, and one tool for the loaded agent.

The assistant has two `mcp` toolsets:

- the factory's tools, as before: every write of an agent goes through them, and only the factory API saves;
- a company tool for git, prepared by the IT, with which it only reads the folder of the agent Paul asks for. It reads
  a repository with nothing else: no git program in its image, neither `shell` nor `fetch`.

The factory API serves one more tool, which takes a whole agent: its name, its definition and its other files. The
factory checks it as any other agent and keeps all of it as a draft, or nothing, and returns why.

```
Paul ──"load agents/support-rh"──▶ assistant ──git tool──▶ MCP server for git ──https──▶ repository
                                       │
                                       └──one call: name, definition, files──▶ factory-api
                                              every check passes: draft "support-rh"; else nothing
```

The rest of ADR 2 is unchanged: the factory API serves the tools that start an agent, write a file of its workspace,
submit its definition, declare it ready and publish it; a refusal returns its reason to the assistant, which fixes and
submits again. The factory never reads a repository and does not keep where an agent comes from.

## Consequences

- Only the factory API still writes an agent's workspace, and only the assistant asks it to.
- The assistant can now call one company tool, where it only saw them before. Its container reaches the MCP server
  for git; the repository is reached by that server, not by the assistant.
- "Https only, public repositories only" is an instruction of the assistant unless the git tool enforces it: the
  factory never sees the address.
- The files of a loaded agent go through the model, which may change them: what the factory keeps is what the
  assistant sent, not proven to be what the repository holds.
- Without the git tool, the assistant loads nothing and says so; building an agent step by step still works.
- Still to decide: which MCP server of the MCP registry, and how the assistant receives a company tool
  ([P22](../README.md#open-points)).
- The model has to show the git repositories as an external system, the assistant calling the git company tool, and
  the loading among the factory's tools.
