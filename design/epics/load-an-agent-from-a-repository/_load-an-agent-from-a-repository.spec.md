---
name: Load an agent from a repository
status: done
milestone: F13
priority: 19
adr: [3, 4, 5, 20, 22]
packages: [factory-api]
---

# Load an agent from a repository

## Goal

Paul, agent creator, keeps his agents in a git repository, one folder each: the need, the definition and the other
files, such as the skills. The assistant reads the folder and hands the whole agent to the factory in one go; the
factory checks it like any other and keeps all of it as a draft, or nothing, so that Paul does not have to describe
it again.

## Out of scope

- Reading the repository: its address, the folder of the agent, the branch, the files left out, and how Paul and the
  assistant talk about it: epic "Ask for an agent from a repository" (B9).
- Private repositories: later ([P21](../../architecture/README.md#open-points)).
- Updating an agent of the factory from its repository: epic "Update an agent from its repository" (F14).
- A button in the factory to load an agent: later, with the same rules.
- Writing an agent of the factory to a repository: epic "Back up an agent to a repository" (F15).
- Loading a skill alone: epic "Bring an existing skill" (B8).

## Business rules

- The factory takes the whole agent in one go, under the name the assistant gives
- A loaded agent is checked like any other, then kept as a draft
- A refused agent leaves nothing in the factory
- Loading never replaces an agent of the factory
- A loaded agent holds 100 KB at most

## Decisions

- The factory never reads a repository, and does not keep where an agent comes from: only the assistant writes a
  workspace, here as elsewhere.
- What the assistant hands over is the agent's workspace as it is. Only the definition is required:

  ```
  support-rh
  ├─ need.md
  ├─ support-rh.yaml                            the definition, named after the agent
  └─ .agents/skills/maternity-leave/SKILL.md    the folder Docker Agent loads the skills from
  ```

- A name that is not a valid agent name is refused, not made readable as when an agent is started: the definition
  carries the same name.
- Each file follows the rules of a file the assistant writes one by one (epic "Keep the agent workspace"): a path
  outside the workspace refuses the whole agent.
- A script is a file like any other, in a skill or elsewhere: the factory has no check for scripts today, and one to
  come would apply to all of them alike.
- The size of a loaded agent is that of all its files together, the definition included: they arrive in one call, and
  all go through the model. The limit is what the assistant's model writes out in one answer, with a margin: a larger
  agent would arrive cut short, and nothing would be loaded.

## Open questions

- Size limit of one file, loaded or written: the same question as in "Keep the agent workspace".
