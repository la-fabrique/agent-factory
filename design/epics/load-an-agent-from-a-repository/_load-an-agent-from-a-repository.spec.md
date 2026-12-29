---
name: Load an agent from a repository
status: todo
milestone: F13
priority: 19
adr: [2, 3, 4, 5, 20]
packages: [factory-api]
---

# Load an agent from a repository

## Goal

Paul, agent creator, keeps his agents in a git repository, one folder each: the need, the definition and the other
files, such as the skills. In the chat, he asks the assistant to load one; the factory reads the folder itself and
checks the agent like any other, so that Paul does not have to describe it again.

## Out of scope

- How Paul and the assistant talk about the loading, such as the assistant asking him which branch to load: epic
  "Ask for an agent from a repository" (B9).
- Private repositories: later ([P21](../../architecture/README.md#open-points)).
- Updating an agent of the factory from its repository: epic "Update an agent from its repository" (F14).
- A button in the factory to load an agent: later, with the same rules.
- Writing an agent of the factory to a repository.
- Loading a skill alone: epic "Bring an existing skill" (B8).

## Business rules

- The factory loads the whole folder of the agent, under the name of the folder
- The factory loads the main branch, unless Paul chose another
- A file the factory cannot keep is left out, and Paul is told
- A loaded agent is checked like any other, then kept as a draft
- A refused agent leaves nothing in the factory
- Loading never replaces an agent of the factory
- The loaded agent no longer depends on the repository

## Decisions

- The folder is the agent's workspace as it is. Only the definition is required:

  ```
  agents/support-rh/
  ├─ need.md
  ├─ support-rh.yaml                            the definition, named after the folder
  └─ .agents/skills/maternity-leave/SKILL.md    the folder Docker Agent loads the skills from
  ```

- A folder whose name is not a valid agent name is refused, not renamed: its definition carries the same name.
- The factory copies the files itself: they never go through the assistant, which could change them.
- Paul may give the address of any public repository: the company keeps no list.
- A loaded skill may hold scripts, unlike those the assistant writes: they run in the agent's isolated container only.

## Open questions

None for now.
