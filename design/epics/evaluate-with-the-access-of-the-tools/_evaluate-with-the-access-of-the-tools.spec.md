---
name: Evaluate with the access of the tools
status: todo
milestone: D3
priority: 16
adr: [6, 14, 19]
packages: [agent-deployer, factory-api]
---

# Evaluate with the access of the tools

## Goal

Paul evaluates the leave agent, which uses the tool "Leave balances", before publishing it. Its answers on his
examples must be the ones employees will get, so the agent under evaluation reaches the payroll software with the key
the IT entered. The deployer runs the evaluation, with Docker Agent's own evaluation and the agent's access, since the
factory never handles a key.

## Out of scope

- Keeping the examples and showing their results to Paul: epic "Evaluate an agent".
- Simulating a tool during an evaluation, so that a tool that writes changes nothing in the company: later. Until
  then, an evaluation reaches the real tools.
- Several environments (staging, production).

## Business rules

- An agent under evaluation reaches its tools with the access the IT entered

## Open questions

- The deployer contract of an evaluation: what the factory sends (definition, examples, tools) and what it gets back.
  To settle first, with the decision that replaces how evaluations run today.
- Can Docker Agent's evaluation target an agent already running, or does it always start the agent itself?
