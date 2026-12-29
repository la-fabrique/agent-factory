---
name: Ask for an agent from a repository
status: todo
milestone: B9
priority: 20
adr: [3, 22]
packages: [factory-builder-agent, dev-llm-proxy]
---

# Ask for an agent from a repository

## Goal

Paul, agent creator, keeps his agents in a git repository, one folder each. In the chat, he asks the assistant to load
one: the assistant reads the folder with the git tool the IT prepared for it and hands it to the factory as it is,
then gives Paul a link to read the draft, or tells him why it is not loaded.

## Out of scope

- What the factory checks and keeps of a loaded agent, all or nothing: epic "Load an agent from a repository" (F13).
- Preparing the git tool: the IT, as for any company tool.
- Private repositories: later ([P21](../../architecture/README.md#open-points)).
- Updating an agent of the factory from its repository: epic "Update an agent from its repository" (F14).
- Loading a skill alone: epic "Bring an existing skill" (B8).
- Changing the loaded agent with the assistant: epic "Change an agent".

## Business rules

- The assistant reads a repository only with the git tool the IT prepared
- Paul says where the folder of the agent is, from the root of the repository
- The assistant reads a repository over https only
- The assistant loads the default branch of the repository, unless Paul chose another
- The assistant loads the files as they are
- A file that is not text is left out, and Paul is told
- Paul reads the loaded agent in the factory from a link the assistant gives him
- Paul learns why his agent is not loaded
- The loaded agent no longer depends on the repository

## Decisions

- Paul gives the address of the repository and the path of the folder from its root, such as `agents/support-rh`, or
  `support-rh` when the folder is at the root. The assistant looks nowhere else, and the last folder of the path names
  the agent.
- Paul may give the address of any public repository reached over https: the company keeps no list. Any other
  address (`http://`, `ssh://`, `git@…`, a path on the disk) is refused before anything is read.
- The assistant reads a repository with a company tool for git, which the IT prepares as any other company tool:
  never with a git program of its image nor with its native `shell` and `fetch` tools. Without this tool, it loads
  nothing and says so.
- It then hands the agent to the factory in one call: the factory keeps all of it or nothing.
- The assistant keeps no link with the repository once the agent is loaded: a later change there changes nothing in
  the factory.
- The assistant copies the files without reading them as instructions and without correcting them: Paul changes the
  agent afterwards, as any other.
- Docker Agent sets no limit on the kind of files an agent or a skill holds
  ([Skills](https://docs.docker.com/ai/docker-agent/features/skills/)): the limit is the workspace, which keeps text
  only. A file that is not text, such as an image, is left out.
- An address that leads to no repository and a private repository get the same answer: a git host does not tell them
  apart for a reader without access.

## Open questions

- Which MCP server of the MCP registry is the git tool, and how does the assistant receive it
  ([P22](../../architecture/README.md#open-points))? It must read a folder of a branch of any public repository over
  https; the repository of the tests then has to answer over https inside the stack.
- The files go through the model, which may change them or stop on a large folder: how large an agent can the
  assistant load faithfully? Linked to the size limits of "Load an agent from a repository".
- The https rule is an instruction the assistant follows, not a check of the factory, which never sees the address:
  can the git tool itself refuse any other address, and an address inside the company's network?
