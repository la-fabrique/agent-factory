---
status: accepted
date: 2026-12-29
elements: [assistant, mcpToolsServer, factoryApi, agentWorkspaces, gitRepositories]
supersedes: "0022"
superseded-by: null
---
# 0024. The assistant reads a git repository with a fixed command of its image and loads the agent in one call

## Context

[ADR 22](0022-the-assistant-reads-a-git-repository-through-a-company-tool-and-loads-the-agent-in-one-call.md) has the
assistant read a repository through a company tool for git, an MCP server the IT prepares. Two things stop it:

- a company tool is prepared for the agents of a team: nothing gives one to the assistant;
- the MCP server for git we looked at in the MCP registry would be one more service to run, and we did not find that it
  refuses an address that is not https: the rule would stay an instruction given to the model.

ADR 22 rejected a git program in the image because it came with the free `shell` tool: any command, to any address.
Docker Agent also has a native [`script` tool](https://docs.docker.com/ai/docker-agent/tools/script/): the command is
written in advance and the model only fills in its declared parameters.

## Options considered

1. **A company tool for git**, as in ADR 22. + The IT chooses the server and can withdraw it; the repository is not
   reached from the assistant's container. − The two obstacles above.
2. **A git program in the image and the free `shell` tool.** + Nothing to write. − Https only, the folder and the files
   left out are instructions the model may not follow.
3. **A git program in the image, called by a fixed command** declared as a `script` tool. + Native, no service to add;
   the command itself applies the rules. − The IT cannot withdraw it; the assistant's container goes out to the
   repositories.

## Decision

Option 3. The assistant's image holds a git program and one command, which takes the address of the repository, the
folder of the agent and, if Paul chose one, the branch. The command:

- refuses any address that is not https before it reads anything;
- reads the branch, or the default one, into the container's temporary memory, without its history;
- returns the text files of the folder, and the names of the files it leaves out because they are not text;
- gives up after a delay, which the `script` tool does not do itself, and says why it failed.

```
Paul ──"load agents/support-rh"──▶ assistant ──address, folder, branch──▶ fixed command ──https──▶ repository
                                       │
                                       └──one call: name, definition, files──▶ factory-api
                                              every check passes: draft "support-rh"; else nothing
```

The assistant loses the native `shell` and `filesystem` tools: with them, the files of a repository that give orders
could have it run any command or show any file of its container, its LLM key included. It needs neither: it writes
through the factory's tools and Docker Agent loads its skills with a tool of their own. The agents it produces may
still use both, as [ADR 6](0006-native-tools-in-hardened-container.md) allows.

What ADR 22 decided for the factory stays:

- the factory API serves a tool that takes a whole agent, its name, its definition and its other files, checks it as
  any other agent, and keeps all of it as a draft or nothing, and returns why;
- it also serves the tools that start an agent, write a file of its workspace, submit its definition, declare it ready
  and publish it: every write of an agent goes through them, and only the factory API saves;
- it never reads a repository and does not keep where an agent comes from.

## Consequences

- No company tool to prepare: loading an agent works as soon as the assistant runs. The IT can stop it only through
  the network of the assistant's container.
- The assistant's container reaches the repositories itself, on the internet or inside the company's network, as long as
  they are read without an access. Paul can thus have it call any https address it reaches: the command returns only
  the files of a git repository, but its errors may show that an address exists. A company that wants less limits the
  network of the container.
- The command is the only program the assistant can start, so its rules cannot be bypassed.
- The files still go through the model, which may change them: what the factory keeps is what the assistant sent, not
  proven to be what the repository holds.
- [ADR 23](0023-the-factory-backs-up-an-agent-to-a-configured-git-repository-through-a-git-host-port.md) mentions the git
  company tool for the loading: read this command instead. Its own decision does not change.
- The model shows the assistant reading the git repositories itself, no longer through a company tool.
