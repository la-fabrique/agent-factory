---
status: accepted
date: 2026-12-11
elements: [vault, agentDeployer, agentPublication, producedAgent]
supersedes: null
superseded-by: null
---
# 0014. The access of a company tool is kept in the vault and given to the agent at start

## Context

A company tool needs values the IT alone knows: a key, an address. The creator and the assistant never handle them,
and the factory must still tell Paul when one is missing. Docker Agent reads a value named `${env.NAME}` in a toolset
from the agent's environment when it starts; this holds for every toolset that carries access, except OAuth ([Docker
Agent capabilities](../explorations/docker-agent-capabilities.md)). The platform already runs OpenBao, for the token
of each published agent.

## Options considered

1. **OpenBao, one entry per company tool, entered by the IT in OpenBao itself.** + No screen and no write API to
   build; one place for plain values and secrets; rights per role. − The IT works in two places, the registry for the
   company tool and the vault for its values; the agent holds the values.
2. **The `Secret` kind of the agent registry.** + Same place as the company tool. − No resource can refer to it.
3. **An administration screen of our own.** − A brick to build and secure, that the assistant must never reach.
4. **A gateway or a proxy that adds the secret outside the agent.** + The agent never holds it. − A brick to build or
   a product with its own users and teams; MCP only for the gateways compared.

## Decision

Option 1. A key/value mount of OpenBao, version 2, holds one entry per company tool, at the company tool's name, with
one key per variable of its toolset.

| Role | Rights in the mount | What it does |
| :--- | :--- | :--- |
| IT | writes the entries, and may read them | enters and replaces the values |
| Factory | reads the names of the entries and of their keys, never a value | blocks a publication with a missing value |
| Deployer | reads the values | gives them to the agent |

When publishing, the factory gives the deployer the names of the agent's company tools. The deployer reads their
values and starts the agent with them as environment variables, and with nothing of the other company tools.

```
IT ──writes company-tools/leave-balances: PAYROLL_KEY_RO, PAYROLL_API_URL──▶ OpenBao
factory-api ──reads which keys exist──▶ OpenBao
factory-api ──publish agent conges, company tools: [leave-balances]──▶ deployer
deployer ──reads the values of leave-balances──▶ OpenBao
deployer ──starts the agent with PAYROLL_KEY_RO, PAYROLL_API_URL──▶ produced agent
```

Checked on OpenBao 2.7.3 through its CLI: a role that writes without reading, a role that reads the names of the keys
and is denied the values.

## Consequences

- A published agent holds the secrets of its company tools ([R8](../README.md#accepted-risks)); a proxy that adds them
  outside the agent would change where the value is added, not this model.
- A replaced value reaches the agent at its next publication.
- A company tool that signs in with OAuth cannot be prepared this way.
- OpenBao's web interface is turned on for the IT, who signs in through Keycloak; neither is set up yet
  ([H4](../README.md#hypotheses-to-confirm)).
- The deployer contract has to carry the names of the agent's company tools.
- The model has to show the IT entering values in the vault, the factory reading which exist, and the deployer reading
  them.
