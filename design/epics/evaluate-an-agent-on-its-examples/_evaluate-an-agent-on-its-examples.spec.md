---
name: Evaluate an agent on its examples
status: todo
milestone: E1
priority: 18
adr: [25, 27]
packages: [evaluator-api, evaluator-runner]
---

# Evaluate an agent on its examples

## Goal

Paul, agent creator, wants to know that the HR support agent answers well before his colleagues use it. The
evaluator keeps his examples, runs each one on the agent the factory gives it and tells, example by example, whether
the answer says what he expects, and why not; it gives the factory the result. What it keeps about an agent never
reaches another agent under the same name.

## Out of scope

- Writing the examples with Paul and fixing the agent when one fails: epic "Check an agent on examples".
- Checking the company rules before an evaluation, showing the result next to the agent and keeping a failing agent
  from being ready: epic "Take the result of an evaluator".
- Browsing the evaluations and their history: epic "Browse the evaluations".
- Reaching the company tools with the access the IT entered: epic "Evaluate with the access of the tools".
- Stand-ins for the tools that change data during an evaluation: a later version.

## Business rules

- The evaluator keeps the examples of an agent under the agent's identity, never its name
- The evaluator runs every example on the agent the factory gives it
- Each example passes or fails, with why it fails
- A changed example makes the evaluation out of date
- The evaluator gives the factory the result of each evaluation
- The evaluator forgets the examples of an agent the factory no longer knows

## Open questions

- The scenarios of the epic "Evaluate an agent" (F7) where the factory keeps the examples and runs them move here
  once this epic is done: retire them from F7 then, or rewrite them?
