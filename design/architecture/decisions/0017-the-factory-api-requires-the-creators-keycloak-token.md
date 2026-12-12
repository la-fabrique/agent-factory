---
status: superseded
date: 2026-12-10
elements: [restApi, factoryUi, keycloak]
supersedes: null
superseded-by: "0021"
---
# 0017. The factory API requires the creator's Keycloak token

## Context

[ADR 10](0010-factory-ui-without-conversation.md) signs Paul in to the factory UI through Keycloak, but the factory
API checked nothing: anyone reaching the UI's nginx, or the API on its network, could list every agent, read their
workspaces and evaluations, declare one ready, change a requested tool or delete a published agent. The deletion runs
with the factory's own publisher token ([ADR 8](0008-the-agent-registry-requires-a-keycloak-token.md)), so it also
withdrew the agent from the registry without anyone signing in.

## Options considered

- **Check the token in nginx (auth proxy)**: the API stays unchanged, but any caller on the API's network still
  bypasses it.
- **Check the token in the factory API**: one rule wherever the call comes from; every caller of `/api` (UI, tests)
  needs a token.

## Decision

Every `/api` route of factory-api requires `Authorization: Bearer <token>`, a Keycloak access token of the realm
`KEYCLOAK_ISSUER` for the audience `factory-api` (`FACTORY_API_AUDIENCE`). factory-api checks its RS256 signature
against the realm's keys (JWKS), its issuer, audience and expiry. Without a valid token it answers 401; when Keycloak
cannot give its keys, 503. The `factory-ui` client adds the `factory-api` audience to the person's token.

`/health` and the assistant's tools (`/mcp`) stay outside: the assistant's link is for agent creators only
([ADR 20](0020-publication-groups-listed-in-the-factory-configuration.md)).

```
Paul ──sign in (PKCE)──▶ Keycloak ──token, aud factory-api──▶ factory UI
factory UI ──DELETE /api/agents/conges-paie, Bearer──▶ factory-api ──keys (JWKS)──▶ Keycloak
anyone ──DELETE /api/agents/conges-paie, no token──▶ factory-api ──▶ 401
```

## Consequences

- Only a person signed in to the realm reaches the factory API; tests sign Paul in through the `factory-ui` client.
- Any signed-in person may still use the factory: who may (anyone, or agent creators only) is open, as is the owner
  of an agent.
- The model shows the factory REST API checking tokens against Keycloak.
