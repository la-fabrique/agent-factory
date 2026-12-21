---
status: accepted
date: 2026-12-12
elements: [agentChat, assistant, mcpToolsServer, restApi, factoryUi, keycloak, validatedMcpCatalog, definitionCheck]
supersedes: null
superseded-by: null
---
# 0011. The factory API and the assistant's tools require the person's Keycloak token

## Context

[ADR 8](0008-factory-ui-without-conversation.md) signs Paul in to the factory UI through Keycloak. An open factory
API would let anyone on its network list every agent, read their workspaces, declare one ready or delete a published
agent. Behind the assistant's tools (`/mcp`), factory-api must also know who talks to the assistant: Paul, in
`human-resources`, must not be offered the tool "Payroll data" of `payroll-managers`. The MCP specification (2026-07-28, Authorization) requires the server
to derive the user from an access token issued for it (its `sub`), never from an identifier the client sends.

The chat exchanges the person's token for the audience an agent declares, and sends it on each AG-UI run.
Docker Agent `serve api` relays incoming headers to toolsets (`${headers.NAME}`); `serve ag-ui` does too in
la-fabrique's fork (docker/docker-agent#5181, not released yet).

## Options considered

Where the token is checked: **in nginx (auth proxy)**, which any caller on the API's network bypasses, or **in the
factory API**, one rule wherever the call comes from. The second is kept.

How the person's token reaches `/mcp`:

- **Relay the person's token in a header of the AG-UI run**: the MCP server checks a token issued for it, as the MCP
  specification asks; needs header forwarding in `serve ag-ui`, only in the fork for now.
- **Send the person in the run body (`forwardedProps`)**: no Docker Agent change, but the field has no defined
  meaning, may be echoed in `RUN_STARTED.input`, and gives the server an identifier it cannot verify.
- **MCP OAuth from the assistant itself**: standard, but its token store is per process, not per person served, and
  the person is not in front of the assistant's OAuth flow.

## Decision

Every `/api` and `/mcp` call to factory-api requires `Authorization: Bearer <token>`, a Keycloak access token of the
realm `KEYCLOAK_ISSUER` for the audience `factory-api`. factory-api checks its RS256 signature against the realm's
keys (JWKS), its issuer, audience and expiry: 401 without a valid token, 503 when Keycloak cannot give its keys.
Only `/health` stays open.

The token must be a person's: `chat-api`, which holds the `factory-api` scope to exchange tokens, can also ask
Keycloak for a token of its own with that audience (`client_credentials`). factory-api refuses a token without a
sign-in session (`sid`) or with a `client_id` claim, which Keycloak sets on a client's own token only.

The person's token reaches `/mcp` through the assistant, which relays it without reading it:

- the assistant declares the audience `factory-api` in the agent registry; the chat exchanges the person's token for
  it and sends it in `X-Forwarded-Access-Token` on each AG-UI run;
- the assistant's `mcp` toolset sends `Authorization: Bearer ${headers.X-Forwarded-Access-Token}`.

factory-api reads the creator's teams from the token's groups: the assistant lists, and a definition uses, only the
company tools of these teams.

```
Paul ──sign in──▶ chat ──exchange, audience factory-api──▶ Keycloak
chat ──AG-UI run, X-Forwarded-Access-Token──▶ assistant
assistant ──MCP submit_agent_definition, Bearer <Paul's token>──▶ factory-api ──keys (JWKS)──▶ Keycloak
factory-api: groups [human-resources] ──▶ "Leave balances" accepted, "Payroll data" refused
anyone ──MCP, no token──▶ factory-api ──▶ 401
```

## Consequences

- Only a person signed in to the realm reaches the factory API and the assistant; tests call both with Paul's token.
- The `factory-ui` client adds the `factory-api` audience to the person's token.
- Docker Agent is built from la-fabrique's fork until header forwarding is in a release.
- The model shows the assistant's tools checking tokens against Keycloak, and the chat sending the person's token to
  the assistant.
