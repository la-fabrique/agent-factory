---
status: accepted
date: 2026-12-10
elements: [agentPublication, mcpToolsServer, assistant, agentDeployer, agentRegistry]
supersedes: null
superseded-by: null
---
# 0015. Publication groups listed in the factory's configuration

## Context

The agent registry offers an agent only to the groups of its `la-fabrique.github.io/groups` annotation. Paul chooses who uses his agent when he publishes
it, through the assistant: none (everyone), one or several groups. A Keycloak realm also holds groups that are not
meant for publication (the agent creators, technical groups).

## Options considered

- **Read the groups from Keycloak**: always up to date, but the factory needs an admin API access and offers every
  group, technical ones included.
- **A list in the factory's configuration**: the company names the groups agents are published for; one more
  setting to keep in line with Keycloak.

## Decision

factory-api reads the groups from `AGENT_GROUPS`, comma-separated. The MCP tool `list_agent_groups` gives them to the
assistant; `publish_agent` takes the groups Paul chose and refuses any other one, giving the possible ones. The
factory gives them to the agent deployer
([ADR 19](0019-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md)), which writes them in the
`la-fabrique.github.io/groups` annotation of the `Agent`, and leaves it out when Paul chose none. Republishing replaces them.

```
Paul ──"who can use it?"──▶ assistant ──list_agent_groups──▶ factory-api: human-resources, it, executive-committee
Paul ──"for human-resources"──▶ assistant ──publish_agent support-rh [human-resources]──▶ factory-api
factory-api ──publish support-rh [human-resources]──▶ agent deployer
agent deployer ──Agent support-rh, groups: human-resources──▶ agent registry
agent registry ──▶ offers support-rh to the members of human-resources only
```

## Consequences

- A group added in Keycloak is offered to Paul only once it is added to `AGENT_GROUPS`.
- A group removed from `AGENT_GROUPS` stays on the agents already published for it until they are republished.
- The factory does not show an agent's groups yet.
