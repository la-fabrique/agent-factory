---
name: Run the published agents
status: done
milestone: F2
priority: 15
adr: [17]
packages: [factory-api]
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
- Giving their access to the tools of the agent: epic "Give their access to the tools of a published agent".
- Another runtime than Docker (micro-VMs, Kubernetes), and moving the published agents to it.
- Running the evaluations through the deployer: they still start their containers from the factory.
- What the deployer does with the request (starting and restarting the agent, its token, its LLM key): the
  agent-deployer repository. The scenarios stand in for the deployer and run no published agent.

## Business rules

- The deployer runs the agent the factory publishes
- Publishing an agent again unchanged asks for the same version
- An agent that does not start is not published
- A deletion the deployer does not confirm leaves the agent as it was
