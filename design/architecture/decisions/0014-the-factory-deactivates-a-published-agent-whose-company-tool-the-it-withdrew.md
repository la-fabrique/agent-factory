---
status: accepted
date: 2026-12-12
elements: [agentPublication, validatedMcpCatalog, agentWorkspaces, agentDeployer, agentRegistry, restApi]
supersedes: null
superseded-by: null
---
# 0014. The factory deactivates a published agent whose company tool the IT withdrew

## Context

The IT withdraws a company tool by removing its `CompanyTool` resource from the agent registry, outside the factory
([ADR 3](0003-a-company-tool-is-a-companytool-resource-of-the-agent-registry.md)). Nothing reacts: a published agent
that uses it keeps running and the chat keeps offering it. The factory checks the tools only when an agent is
published. The deployer receives the names of the agent's company tools
([ADR 12](0012-the-access-of-a-company-tool-is-kept-in-the-vault-and-given-to-the-agent-at-start.md)) but its status
does not give them back, and the agent's last draft may differ from the definition it was published with.

## Options considered

1. **The factory checks periodically.** + The factory already knows the company tools of each agent and its states;
   the deployer contract does not change. − A periodic task in the factory; a withdrawal shows only at the next round.
2. **The deployer watches the `CompanyTool` resources** and reports a deactivated state with its reason, from which
   the factory derives the draft. − The deployer contract changes, and every runtime's deployer redoes the logic.

## Decision

Option 1.

- At publication, the factory records the names of the agent's company tools beside its workspace.
- A periodic task of the publication module compares them with the company tools of the agent registry.
- When one is gone, the factory withdraws the agent through the deployer, erases its ready mark, so the agent is a
  draft again, and keeps the reason. The factory shows that reason with the agent until it is published again.

```
IT ──removes CompanyTool leave-balances──▶ agent registry
factory-api (every N s) ──lists the company tools──▶ agent registry
   conges was published with leave-balances, now gone
factory-api ──DELETE /agents/conges──▶ deployer ──withdraws the declaration──▶ agent registry ──▶ chat
factory-api ──erases the ready mark, keeps "tool Leave balances withdrawn"──▶ workspace volume
Paul ──lists his agents──▶ factory-api: conges, draft, deactivated: tool « Leave balances » withdrawn
```

## Consequences

- Easier: the deployer stays the same for every runtime; a deactivated agent is an ordinary draft, built again and
  published as any other.
- Harder: the factory runs a periodic task, whose interval is a setting; between two rounds the agent still answers.
- The model shows the publication module reading the company tools, withdrawing agents through the deployer and
  writing beside the workspace, and the REST API reading the reason of a deactivation.
