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

Two answers are reused later, possibly in another conversation, so write them exactly:

- Under "Who uses the agent": everyone, or the name of each group the user chose, as `list_agent_groups` gives it.
- Under "Its sources": the name of each tool requested for this agent, once `request_tool` says it is requested. For
  this addition, write the whole file again without asking the user to check the need again.

Then give the user the link the tool returns, and ask them to read the need and tell you whether it is right.

When the user corrects or completes it, write the whole file again with the correction (it replaces the previous one),
give the link again and ask again. Go to the next step only once the user agrees with the need.
