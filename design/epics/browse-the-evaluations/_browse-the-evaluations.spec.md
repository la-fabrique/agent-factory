---
name: Browse the evaluations
status: todo
milestone: E1
priority: 19
adr: [27]
packages: [evaluator-ui, evaluator-api]
---

# Browse the evaluations

## Goal

Paul, agent creator, wants to understand why the HR support agent fails an example, and whether it gets better from
one evaluation to the next. In the evaluator, he browses the evaluations of his agent, opens one to read each
example's result and why it fails, and follows one example across the evaluations.

## Out of scope

- Adding or changing an example, or starting an evaluation, from the evaluator's screens: only the assistant does it,
  for now.
- Running the examples: epic "Evaluate an agent on its examples".
- Evaluating a published agent on real conversations: control of published agents (vision).

## Business rules

- Paul sees the evaluations of his agent, the latest first, with how many examples pass
- An evaluation shows each example, whether it passes, and why it fails
- An example shows its result in each evaluation
- Paul sees only the evaluations of the agents of his teams

## Open questions

- Campaign: are the evaluations grouped between two definitions of the agent? Does a changed example start a new
  group, and what does a group say once the agent is published?
- What a result keeps to understand a failure: the agent's answer, the tools it called?
- Does a role other than agent creator read the evaluations of every agent?
