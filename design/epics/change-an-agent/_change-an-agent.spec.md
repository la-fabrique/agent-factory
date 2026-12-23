---
name: Change an agent
status: done
milestone: B6
priority: 10
adr: [2, 4, 5, 17]
packages: [factory-builder-agent, factory-api]
---

# Change an agent

## Goal

Paul, agent creator, published the HR support agent a month ago; the leave policy changes. He asks the assistant to
change "support-rh": the assistant takes up the agent where it is instead of starting a new one, and Paul publishes
the new version under the same name. Until then, his colleagues keep talking with the previous version.

## Out of scope

- Starting a new agent and refusing a taken name: epic "Check each step of the build".
- Evaluating the new version and marking the previous result out of date: epics "Evaluate an agent" and "Take the
  result of an evaluator".
- Going back to a previous version: epic "Go back to a previous version". The factory keeps each published version.
- Changing an agent from the factory screens: only the assistant writes.
- Showing the new version of a published agent in the factory: epic "Browse the factory".

## Business rules

- The assistant changes an existing agent under its own name
- The assistant starts from the agent's current need
- The published version stays in service until the new one is published
- Publishing the new version replaces the previous one

## Decisions

- Any agent creator may change any agent of the factory: the factory records no owner.
