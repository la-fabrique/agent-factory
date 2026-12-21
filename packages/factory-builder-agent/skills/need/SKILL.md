---
name: need
description: Write the need of the agent being built, for the user to check in the factory before any tool or definition.
---

# Write the need

Once the user has answered your questions, write the need you understood in the file `need.md` of the agent's
workspace, with the `write_workspace_file` tool (the agent is the name the user agreed to). Never write it with the
filesystem toolset: only that tool puts it where the user reads it.

`need.md` always has these four headings, in this order, written in the user's language:

1. Who uses the agent
2. What it answers
3. What it must not do
4. Its sources

Under each heading, a few short sentences in the user's own words. Write only what the user said or agreed to; leave
a heading empty rather than guess.

Two answers are reused later, possibly in another conversation, so write them exactly, each on its own line. The words
`Groups:` and `Requested tool:` stay in English whatever the user's language:

- Under "Who uses the agent": `Groups: everyone`, or `Groups: ` and the name of each group the user chose, as
  `list_agent_groups` gives it (for example `Groups: human-resources, it`). Write it only from the user's choice, never
  from a description such as "all employees".
- Under "Its sources", for each tool requested for this agent, once `request_tool` says it is requested:
  `Requested tool: ` with its name, then what the user asked it to do, reading or writing included (for example
  `Requested tool: donnees-paie: reads each employee's leave balance, changes nothing`).

When you write the need again only to change its groups or to add a requested tool, keep all the rest of the current
need word for word, and stop there: do not ask the user to check the need again. What follows is for every other
writing of the need.

Then give the user the link the tool returns, and ask them to read the need and tell you whether it is right.

When the user corrects or completes it, write the whole file again with the correction (it replaces the previous one),
give the link again and ask again. Go to the next step only once the user agrees with the need.
