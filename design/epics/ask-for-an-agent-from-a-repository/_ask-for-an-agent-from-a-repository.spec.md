---
name: Ask for an agent from a repository
status: done
milestone: B9
priority: 20
adr: [24]
packages: [factory-builder-agent, dev-llm-proxy, dev-git-host]
---

# Ask for an agent from a repository

## Goal

Paul, agent creator, keeps his agents in a git repository, one folder each. In the chat, he asks the assistant to load
one: the assistant reads the folder and hands it to the factory as it is, then gives Paul a link to read the draft, or
tells him why it is not loaded.

## Out of scope

- What the factory checks and keeps of a loaded agent, all or nothing: epic "Load an agent from a repository" (F13).
- Private repositories: later ([P21](../../architecture/README.md#open-points)).
- Updating an agent of the factory from its repository: epic "Update an agent from its repository" (F14).
- Loading a skill alone: epic "Bring an existing skill" (B8).
- Changing the loaded agent with the assistant: epic "Change an agent".

## Business rules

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
- Paul may give the address of any repository reached over https and read without an access, on the internet or inside
  the company's network: the company keeps no list. Any other address (`http://`, `ssh://`, `git@…`, a path on the
  disk) is refused before anything is read.
- The assistant reads a repository with a command of its own, the same each time: Paul has nothing to
  prepare, and the IT only when the certificate of its git host comes from the company's own authority: the assistant is
  given this authority. It can run no other command and read no file of its own container.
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

- The files go through the model, which may change them or stop on a large folder: how large an agent can the
  assistant load faithfully? Linked to the size limits of "Load an agent from a repository".
