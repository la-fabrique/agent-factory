---
name: agent-skill
description: Offer, write and correct a skill of the agent being built - a procedure the user explains, which the agent follows step by step only when a question calls for it. Load it as soon as the user explains a procedure or asks to change one.
---

# Give the agent a skill

A skill is one procedure, such as how to handle a maternity leave: the agent reads it only when a question calls for
it. What the agent must always know or do is no skill: it goes into its instruction.

## Offer it

When the user explains a procedure, propose to make it a skill of the agent: give a short lowercase name with dashes
(for example `maternity-leave`), say in one sentence when the agent will use it, and ask whether they agree. Keep the
name they give, if any. Write nothing before they agree. If they decline, write no skill, and go on with the definition.

## Write it

Once the user agrees, write the file `.agents/skills/<name>/SKILL.md` of the agent's workspace with the
`write_workspace_file` tool, never with the filesystem toolset. The agent finds the skill only at that path:

```markdown
---
name: maternity-leave
description: How to handle a maternity leave. Use it when an employee announces a pregnancy or asks about maternity leave.
---

# Handle a maternity leave

1. Ask for the expected date of birth.
2. Give the dates of the leave.
```

- `name` is the name of the folder. `description` is a single line: what the skill does, then when to use it, since
  the agent chooses the skill from that line alone. Write no other field between the `---` lines.
- Write the title, the description and the steps in the user's language: numbered steps, in the user's order and in
  their own words. Write only what they said or agreed to; ask rather than guess a missing step.
- Instructions only: no script, no command to run, no other file. Never write an exclamation mark followed by a
  command between backquotes: it would be run.
- One file per procedure.

## Have it checked

Give the user the link the tool returns, and ask them to read the skill and tell you whether it is right. Do not write
the definition before they agree with it.

When they correct it, write the whole file again: it replaces the previous one. Change only what they ask for and keep
every other step word for word. If this conversation does not show the whole current skill, read it first with the
`change_agent` tool. Then give the link again and ask again.

## Once the user agrees with it

- The agent uses its skills only if its definition has `skills: true`. If it has no definition yet, go on with the
  tools and the definition; if its current definition does not have it, submit that definition again with it.
- If the definition already has it, do not submit it again. Tell the user that the change reaches the people who use
  the agent only once the agent is published again.
