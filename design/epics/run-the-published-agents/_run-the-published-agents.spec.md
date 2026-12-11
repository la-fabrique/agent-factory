---
name: Run the published agents
status: todo
milestone: D1
priority: 15
adr: [19]
packages: [agent-deployer, factory-api, agent-registry]
---

# Run the published agents

## Goal

Paul publishes the HR support agent; it must run and answer in the chat whatever runtime the company chose. The
deployer alone runs the published agents and holds the runtime's access; the factory only tells it which agent to
run, by names and references. The first deployer runs Docker containers, so that the company can later install
another one, for micro-VMs or Kubernetes, without changing the factory.

## Out of scope

- Publishing, deleting and choosing who uses an agent, as Paul lives them: epics "Publish an agent", "Delete an
  agent" and "Choose who uses an agent", whose scenarios must keep passing through the deployer.
- Giving the company settings to the agent: epic "Give the settings to a published agent".
- Another runtime than Docker (micro-VMs, Kubernetes), and moving the published agents to it.
- Running the evaluations through the deployer: they still start their containers from the factory.

## Business rules

- The deployer runs the agent the factory publishes
- Publishing an agent again unchanged keeps it as it runs
- An agent that does not start is not published
- The factory never holds the agent's credentials

## Open questions

- The deployer is down when Paul deletes a published agent: is the deletion refused, or done later?
