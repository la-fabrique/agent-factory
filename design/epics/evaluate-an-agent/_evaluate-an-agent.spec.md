---
name: Evaluate an agent
status: done
milestone: F7
priority: 11
adr: [5, 10, 27]
packages: [factory-api, factory-ui]
---

# Evaluate an agent

## Goal

Paul, agent creator, wants to know that the HR support agent answers well before his colleagues use it. The
evaluator runs each of his examples on the agent's last definition and gives the factory the result; the factory shows
him, example by example, whether the answer says what he expects, and why not. Evaluating is optional, but with an
evaluator attached, an agent is never declared ready while one of its examples fails.

## Out of scope

- Writing the examples with Paul and fixing the agent when one fails: epic "Check an agent on examples" of the agent-evaluator repository.
- Comparing a new version of a published agent with the previous one: a later epic ("evolve" in the vision).
- Evaluating what a published agent answers to the people who use it: control of published agents (vision).
- Paul writing or changing an example in the factory: only the assistant writes, as for the workspace.
- Running an evaluation from the factory: Paul asks the assistant, for now.
- Stand-ins for the tools that change data during an evaluation: a later version.

## Business rules

- Each example passes or fails, with why it fails
- A new definition or a changed example makes the evaluation out of date
- An agent whose examples fail on its last definition cannot be declared ready

## Decisions

- Evaluating is optional: an agent with no example can be declared ready.
- The evaluator keeps the examples and runs them, the factory shows the last result it gives (epic "Take the result
  of an evaluator", and epic "Evaluate an agent on its examples" of the agent-evaluator repository).
- During an evaluation the agent uses its real tools, including those that change data.
- The evaluation is a mark next to the agent's state, like waiting for a tool, not a state of its own: evaluating
  is optional.
- An evaluation that failed still keeps the agent from being ready once a new definition makes it out of date, until
  it is evaluated again; an out-of-date evaluation where every example passed does not.
