---
status: accepted
date: 2026-12-12
elements: [keycloak, restApi, mcpToolsServer, factoryUi, vault, agentChat, assistant, agentCreator, it, platformAdmin]
supersedes: null
superseded-by: null
---
# 0016. A role gives a right on the platform, a group names a team of the company

## Context

`human-resources` or `sales` are teams of the company: they say which company tools a creator may use and who an
agent is published for ([ADR 13](0013-publication-groups-listed-in-the-factory-configuration.md)). Using the
assistant and the factory, or preparing the company tools, is a right on the platform. Held as a group, such a right
cannot be told from a team: a company that renames its teams may remove it, and `AGENT_GROUPS` could offer it as a
publication group.

## Options considered

Where a right lives:

- **Platform rights as groups**, with or without a naming prefix: rights and teams stay mixed, and each new right
  adds a group the company must not touch.
- **Platform rights as realm roles, teams as groups**: one rule; the factory and the vault must read a person's
  roles.

How roles are named:

- **After the people of the vision (`agent-creator`, `it`)**: familiar, but `it` names a department, and "creator"
  names one action among those Paul does.
- **`<entity>-<level>` on the ladder viewer, editor, admin**: the ladder of Kubernetes, Google Cloud or Grafana, each
  level holding the one below; which objects is said apart, by the groups.

## Decision

A **realm role** says what its holder may do on the platform; the platform sets the list. A **group** says which team
of the company a person belongs to, hence on which objects the role applies; the company sets the list.

A person's role is named `<entity>-<level>`. Three entities: an **agent**; a **resource**, what an agent uses and the
IT prepares (a company tool, with its access); the **platform** itself. Three levels, each holding the one below:
`viewer`, `editor`, `admin`.

| Realm role | Held by | Right |
|---|---|---|
| `agent-editor` | agent creators | Use the assistant and the factory: create, publish and delete agents. |
| `resource-admin` | people of the IT | Prepare the company tools: declare and withdraw them, choose their teams, enter their access. |
| `platform-admin` | people who maintain the platform | Change the assistant, see and withdraw any agent. Holds the two roles above. |

Keycloak holds the ladder with composite roles: a token carries the roles its holder's role includes, and a service
checks one role only. A service holds a role of its own, never a person's: `agent-publisher`. Owning an object is not
a role: when a right must be limited to one's own agents, the agent keeps who created it.

Who reads the roles:

- **Factory**: `/api` and `/mcp` refuse a person's token without `agent-editor` (403). The tool requests
  (`/api/tool-requests`) also answer a `resource-admin`: the IT follows them without creating agents. The factory
  UI reads the roles of the same token: it shows a `resource-admin` the tool requests alone, and a person with
  neither role one page saying the factory is reserved for the agent creators. Only a `platform-admin` changes the
  assistant; an `agent-editor` reads it.
- **Assistant**: declared in the agent registry for the role `agent-editor` and no group.
- **Vault**: a `resource-admin` writes the access of the company tools, and nothing else.
- **Chat**: the link to the factory is for the holders of `agent-editor`.

```
Jean  (resource-admin) ──▶ prepares "Leave balances" for human-resources, enters its key
Paul  (agent-editor, group human-resources) ──▶ assistant ──▶ agent "conges" with "Leave balances"
Marie (group human-resources) ──chat──▶ uses "conges"; assistant hidden; factory-api ──▶ 403
Alice (platform-admin) ──▶ changes the assistant; withdraws an agent
```

## Consequences

- A later platform right is a level of the ladder on an entity, never a group nor a role named after a person.
- The roles are documented in `docs/development.md` and the word "resource" in the glossary; both follow every
  change of this list.
- Every group of the company may be used for tools and publication.
- The tokens for the audience `factory-api` must carry the realm roles (`realm_access.roles`).
- The vault must map the Keycloak role `resource-admin` to the right to write the access of the company tools: not
  checked on OpenBao yet.
- Agent Chat reserves its app links by group: until it reserves one by role, the link to the factory is shown to
  everyone, and the factory refuses those without the role.
