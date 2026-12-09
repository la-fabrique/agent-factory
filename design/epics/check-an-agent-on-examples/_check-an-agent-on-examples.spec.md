---
name: Check an agent on examples
status: todo
milestone: B4
priority: 12
adr: [2]
packages: [builder-assistant]
---

# Check an agent on examples

## Goal

Paul, agent creator, knows the questions his team often asks and what a good answer says. The assistant offers him
as many examples as it can, he accepts or declines each one and adds his own; the assistant has the HR support agent
evaluated on them and tells him which fail. When one
fails, Paul tells the assistant what is wrong and it fixes the agent, not the example, until all of them pass.

## Out of scope

- Running the examples, showing the results and keeping a failing agent from being ready: epic "Evaluate an agent".
- Evaluating a published agent again after a change: a later epic ("evolve" in the vision).

## Business rules

- The assistant offers examples and asks Paul for his own once the definition is accepted
- An example is kept only once Paul accepts it
- An example is a question and what the answer must say, in Paul's words
- The assistant tells Paul the result of each example
- The assistant fixes the agent, never the example, and has it evaluated again
- Only Paul changes what an example expects
