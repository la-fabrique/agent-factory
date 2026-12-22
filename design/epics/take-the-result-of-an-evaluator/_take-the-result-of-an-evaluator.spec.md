---
name: Take the result of an evaluator
status: todo
milestone: F10
priority: 17
adr: [5]
packages: [factory-api, factory-ui]
---

# Take the result of an evaluator

## Goal

Paul, agent creator, publishes the HR support agent whether or not the company installed an evaluator. When one is
installed, the factory gives it the agent to evaluate, checked against the company rules, and keeps the result it
gives back, so that Paul sees it next to the agent and never declares ready an agent whose examples fail. The factory
never calls the evaluator.

## Out of scope

- Keeping the examples, running them and showing each example's result: epic "Evaluate an agent on its examples" of the agent-evaluator repository.
- Browsing the history of the evaluations: epic "Browse the evaluations" of the agent-evaluator repository.
- Writing the examples with Paul and fixing the agent: epic "Check an agent on examples" of the agent-evaluator repository.
- Giving each agent an identity never given to another agent: epic "Delete an agent".

## Business rules

- The factory gives an evaluator the agent to evaluate, or why it may not be evaluated
- An evaluator reads what the agent is for, how it is built and what its tools do, without changing it
- An evaluator never mixes two agents that had the same name
- The factory shows the last result an evaluator gave next to the agent
- A new definition makes the result out of date
- Without an evaluator, the factory refuses a result
- Without an evaluator, the factory shows nothing of the evaluation
- Without an evaluator, an agent is declared ready without an evaluation
- An agent whose last result fails cannot be declared ready, even out of date

## Decisions

- The evaluator gives the factory each example's result (question, what the answer must say, passes or not, why),
  not a count: the factory keeps showing the detail of the last evaluation until the evaluator's own screens do.
- When an example changes after an evaluation, the evaluator gives the factory the last result again, marked out of
  date.
- Whoever installs the factory declares whether an evaluator is attached, without giving its address: the factory
  never knows the evaluator. Without one, the factory refuses any result and none blocks an agent from being ready,
  not even one kept from before. The link to the evaluator's screens is set in the factory's web app; the factory
  keeps its own page of the last result, which leads to the evaluator's.
- A result is taken from any call with the token of an agent creator (role `agent-editor`), the token the evaluator
  relays: every agent creator sees and works on every agent.
- An evaluator reads an agent before it has a definition: its need may already be written, enough to prepare examples.
- Reading an agent does not check the company rules, only giving it to evaluate does: a tool withdrawn from Paul's team
  is still described, but the agent may not be evaluated with it.
- The rule on failing examples moved from the epic "Evaluate an agent" (F7) to this epic.
