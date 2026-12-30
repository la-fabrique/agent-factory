---
name: Load an agent from a repository
status: done
milestone: F13
priority: 19
adr: [3, 4, 5, 20, 23, 24, 25, 26]
packages: [factory-api, factory-ui]
---

# Load an agent from a repository

## Goal

Paul, agent creator, has an agent in a git repository of the company, in its own folder: the need, the definition
and the other files, such as the skills. From the factory, he loads it: he chooses the repository among those a
platform administrator configured and gives the folder. The factory copies the folder as it is, checks the agent like
any other and keeps all of it as a draft, or nothing, so that Paul does not have to describe it again.

## Out of scope

- Loading by asking the assistant: Paul loads from the factory only, and no model touches the files.
- A repository nobody configured, public or not: Paul gives no address
  ([P21](../../architecture/README.md#open-points)).
- Configuring a repository and entering its access: epic "Back up an agent to a repository" (F15).
- Updating an agent of the factory from its repository: epic "Update an agent from its repository" (F14).
- Writing an agent of the factory to a repository: epic "Back up an agent to a repository" (F15).
- Loading a skill alone: epic "Bring an existing skill" (B8).
- Rights on a repository (who may load from it): anyone signed in to the factory loads from any configured repository.

## Business rules

- The factory offers to load an agent only when a repository is configured
- Paul chooses the repository among those configured
- Paul says where the folder of the agent is, from the root of the repository
- The agent takes the name of its folder
- The factory loads the default branch of the repository, unless Paul chose another
- The factory copies the files as they are
- A file that is not text is left out, and Paul is told
- A loaded agent holds 1 MB at most
- A loaded agent is checked like any other, then kept as a draft
- A refused agent leaves nothing in the factory
- Loading never replaces an agent of the factory
- Paul learns why his agent is not loaded
- Paul never sees the access to a repository
- The loaded agent no longer depends on the repository

## Decisions

- The factory reads the repository and copies the files itself, byte for byte: neither the assistant nor any model is
  involved.
- The repositories are the ones a platform administrator configured for the backups, with the same access: no second
  list. A private repository is loaded like any other.
- The factory reads a repository the way it writes a backup to it, through the API of its git host: GitHub only, for
  now.
- Paul gives the path of the folder from the root of the repository, such as `agents/support-rh`, or `support-rh` when
  the folder is at the root. The factory looks nowhere else.
- The last folder of the path names the agent. A name that is not a valid agent name is refused, not made readable as
  when an agent is started: the definition carries the same name.
- What the factory copies is the agent's workspace as it is. Only the definition is required:

  ```
  support-rh
  ├─ need.md
  ├─ support-rh.yaml                            the definition, named after the agent
  └─ .agents/skills/maternity-leave/SKILL.md    the folder Docker Agent loads the skills from
  ```

- Docker Agent sets no limit on the kind of files an agent or a skill holds
  ([Skills](https://docs.docker.com/ai/docker-agent/features/skills/)): the limit is the workspace, which keeps text
  only. A file that is not text, such as an image, or a link is left out.
- The text files of a loaded agent hold 1 MB at most in all, with no limit for one file: a folder chosen by mistake, such as
  the one that holds every agent, is refused. The limit of one file is the one of the workspace, an open question of
  "Keep the agent workspace".
- Paul types the folder: the factory lists no agent of a repository.
- A script is a file like any other, in a skill or elsewhere: the factory has no check for scripts today, and one to
  come would apply to all of them alike.
- The factory does not keep where an agent comes from: a later change in the repository changes nothing in the
  factory.
- A backup goes back to the folder the agent was loaded from: the factory finds it there in the repository.
- Every agent creator loads from every configured repository, whatever his teams.
