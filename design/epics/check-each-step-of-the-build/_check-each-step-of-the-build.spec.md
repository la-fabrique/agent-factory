---
name: Check each step of the build
status: done
milestone: B2
priority: 6
adr: [2, 4, 5, 8]
packages: [factory-builder-agent]
---

# Check each step of the build

## Goal

Paul, agent creator, wants the assistant to build the HR support agent he means, not what it guessed. The assistant
builds it step by step and writes what it understood at each step in the agent's workspace. Paul reads it in the
factory and fixes it in the chat before the assistant goes further: a misunderstanding costs one sentence, not a
whole definition.

## Out of scope

- Keeping the workspace, the agent's states and its name rules: epic "Keep the agent workspace".
- Paul changing a file himself in the factory: only the assistant writes.
- Steps after the need (tools, instructions, examples): what they write and whether Paul must agree before the next
  one; later, once the need step is proven.
- Evaluating the agent on Paul's examples: later.

## Business rules

- The assistant starts the agent only under a name Paul agreed to
- The assistant writes the need it understood before offering tools
- Paul reads the need in the factory from a link the assistant gives him
- Paul's corrections go into the need
- The assistant goes further only once Paul agrees with the need

## Decisions

- The method lives in the assistant's skills, one per step, shipped in its image and loaded by Docker Agent
  ([Skills](https://docs.docker.com/ai/docker-agent/features/skills/)); the first one is the need, written in
  `need.md`. A new step changes the skills, not the factory.
- The link comes from the factory: writing a file returns its address in the factory UI, so the assistant needs no
  factory address of its own.
- `need.md` has fixed headings, the ones the assistant asks about: who uses the agent, what it answers, what it must
  not do, its sources. Paul always reads the same shape.

## Open questions

- Which later steps are stops where the assistant waits for Paul's agreement, and which ones go on, Paul reading after?
