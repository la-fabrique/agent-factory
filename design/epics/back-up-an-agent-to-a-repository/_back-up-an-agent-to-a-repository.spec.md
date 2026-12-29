---
name: Back up an agent to a repository
status: todo
milestone: F15
priority: 21
adr: [5, 8, 16, 23]
packages: [factory-api, factory-ui]
---

# Back up an agent to a repository

## Goal

Paul, agent creator, wants a copy of his agent outside the factory. From the agent's page, he backs it up: he confirms
where it goes, and the factory copies the workspace as it is to a branch of a git repository a platform administrator
configured and opens a pull request, which Paul opens to read the copy. When no repository is configured, the factory
does not offer it.

## Out of scope

- Backing up by asking the assistant: Paul backs up from the factory only, and no model touches the files.
- A repository nobody configured: Paul gives no address.
- Backing up without being asked, such as on each publication: later, if needed.
- Backing up the previous versions the factory kept of a published agent: the backup is the workspace as it is now.
- Merging the pull request: a person does it on the git host.
- Loading a backup back into the factory: epic "Load an agent from a repository" (F13), which reads public
  repositories only ([P21](../../architecture/README.md#open-points)).
- Rights on an agent (who may back it up): anyone signed in to the factory can back up any agent.

## Business rules

- A platform administrator configures the repositories of the backups
- The factory offers the backup only when a repository is configured
- Paul chooses the repository among those configured
- Paul confirms where the backup goes before anything is copied
- The factory proposes a folder named after the agent, which Paul may change
- An agent the repository already holds is backed up to its folder
- Paul backs up an agent from the factory, whatever its state
- The backup holds the files of the workspace as they are
- A backup arrives on a branch of its own, with a pull request Paul can open
- A new backup of an agent replaces the previous one on the same branch
- Backing up never changes the agent in the factory
- Paul learns why his agent is not backed up
- Paul never sees the access to a repository

## Decisions

- The factory copies the files itself, byte for byte: neither the assistant nor any model is involved.
- A person who maintains the platform configures the repositories, several if needed, each with a name Paul reads and
  the kind of git host, with the existing role `platform-admin`: no new role, and the IT (`resource-admin`) does not
  configure them. The factory keeps the list; the access to write is entered in the vault, as for a company tool.
- The factory writes to a git host through one interface of its own; each kind of host is one implementation of it.
  The first is GitHub: it pushes the branch and opens the pull request. With no repository configured, the backup
  does not exist: the factory does not offer it and refuses it if asked.
- Before copying, the factory shows Paul the repository, the folder and the branch, and waits for his agreement.
  With one repository configured, it is the one shown; with several, Paul chooses.
- The factory looks in the repository for the agent, and keeps nothing itself: an agent is there when a folder holds
  its definition, the file named after it (`support-rh.yaml`), on the default branch or on its backup branch. It may
  have come from elsewhere than a backup of this factory.
- An agent the repository holds is backed up to its folder, which Paul cannot change. For any other, the factory
  proposes a folder named after the agent, at the root; Paul may give another, inside the repository and not one that
  holds another agent.
- The content of the folder is what "Load an agent from a repository" takes, the need included:

  ```
  support-rh
  ├─ need.md
  ├─ support-rh.yaml
  └─ .agents/skills/maternity-leave/SKILL.md
  ```

- The branch is named after the agent, `backup/support-rh`, and starts from the default branch. The backup of one
  agent never touches the folder of another.
- A new backup adds a commit to the branch, never rewrites it: the folder then holds exactly the workspace, so a file
  that left the workspace leaves the folder. The open pull request is kept; once it is merged or closed, a new backup
  opens a new one.
- A backup that would change nothing in the repository copies nothing and opens nothing: Paul is told the backup is
  up to date.
- A backup that fails leaves the agent as it was; Paul asks again.

## Open questions

- The repository holds the agent in two folders: which one does the factory take? Assumed: it refuses and tells Paul.
- A folder of the repository holds a definition under the agent's name that is not Paul's agent: the backup would
  replace it, in a pull request a person reads before merging. Accepted?
- How does Paul move an agent to another folder of the repository? Assumed: in the repository itself.
- Does every agent creator see every configured repository, or only those of his teams, as for the company tools?
- Is the pull request required of every git host, or only of those that have one, such as GitHub
  ([P23](../../architecture/README.md#open-points))?
- Under which account the factory commits and opens the pull request, and does the commit name Paul?
- A workspace keeps text only: is there a size limit to a backup?
- Which git host stands for GitHub inside the stack of the tests ([P23](../../architecture/README.md#open-points))?
- An agent deleted from the factory: is its backup kept in the repository? Assumed yes, the factory removes nothing
  there.
- The name of a deleted agent can be given again: the new agent then backs up to the same folder and branch as the
  deleted one. Accepted?
