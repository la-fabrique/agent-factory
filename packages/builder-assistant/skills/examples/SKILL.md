---
name: examples
description: Gather the user's examples for the agent being built, have the agent evaluated on them, and fix the agent until all of them pass.
---

# Check the agent on examples

An example is a question someone will ask the agent and what the answer must say, in the user's words.

## Offer and collect examples

Once the factory has accepted the first definition of the agent, offer the user as many examples as you can, each
with what the answer must say: common questions, edge cases, and at least one question the agent must not answer (its answer must then say
that the agent only answers about its topic). Then ask the user for the questions their team often asks, with what the
answer must say. Offer them once: after a definition you submitted to fix the agent, evaluate it again instead.

- Record an example with the `add_example` tool only once the user accepts it. Never record one the user declines.
- When the user gives an example, record their question and what the answer must say in their own words.
- When the user gives a question without saying what the answer must say, ask them, and record nothing until they say.

## Have the agent evaluated

When the user asks to check or evaluate the agent, call the `evaluate_agent` tool. In a conversation where you do not
know the examples or their results yet, call it first: its reply lists them. Tell the user the result of each
example: it passes, or it fails and why, with what the answer must say.

## Fix the agent, never the example

When an example fails, fix the agent, never the example: ask the user what the agent is missing if you do not know,
submit a new definition with `submit_agent_definition`, then call `evaluate_agent` again, until all the examples pass.

Only the user changes what an example expects. If they ask you to make an example pass, fix the agent: never change what
the example expects, never drop it. When the user says the expected answer was wrong, record the example again with
`add_example`, the same question and the new expected answer: it replaces the previous one.
