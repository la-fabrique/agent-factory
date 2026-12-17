---
name: Take the result of an evaluator
status: todo
milestone: F10
priority: 17
adr: [5, 27]
packages: [factory-api, factory-ui]
---

# Take the result of an evaluator

## Goal

Paul, agent creator, publishes the HR support agent whether or not the company installed an evaluator. When one is
installed, the factory gives it the agent to evaluate, checked against the company rules, and keeps the result it
gives back, so that Paul sees it next to the agent and never declares ready an agent whose examples fail. The factory
never calls the evaluator.

## Out of scope

- Keeping the examples, running them and showing each example's result: epic "Evaluate an agent on its examples".
- Browsing the history of the evaluations: epic "Browse the evaluations".
- Writing the examples with Paul and fixing the agent: epic "Check an agent on examples".
- Giving each agent an identity never given to another agent: epic "Delete an agent".

## Business rules

- The factory gives an evaluator the agent to evaluate, or why it may not be evaluated
- The factory shows the last result an evaluator gave next to the agent
- A new definition makes the result out of date
- Without an evaluator, an agent is declared ready without an evaluation
- An agent whose last result fails cannot be declared ready, even out of date

## Open questions

- Who may give the factory a result: any call with the token of a creator of the agent's teams, or also a role or a
  client the factory configuration names?
- A changed example made the factory's result out of date; the factory now sees only the definition: does the
  evaluator give it a new result, marked out of date, when an example changes?
- The rule "An agent whose examples fail on its last definition cannot be declared ready" of the epic "Evaluate an
  agent" (F7) becomes the last rule above once the evaluator gives the result: retire it from F7 when this epic is
  done?
