---
status: accepted
date: 2026-12-12
elements: [agentChat, assistant, mcpToolsServer, restApi, keycloak, validatedMcpCatalog, definitionCheck]
supersedes: "0017"
superseded-by: null
---
# 0021. The factory API and the assistant's tools require the person's Keycloak token

## Context

[ADR 17](0017-the-factory-api-requires-the-creators-keycloak-token.md) checks the person's token on `/api` but keeps
the assistant's tools (`/mcp`) outside. factory-api then cannot know who talks to the assistant: Paul, in
`human-resources`, is offered and may use the tool "Payroll data" of `payroll-managers`. The chat knows the person,
but sends the assistant a shared static token. The MCP specification (2026-07-28, Authorization) requires the server
to derive the user from an access token issued for it (its `sub`), never from an identifier the client sends.

The chat now exchanges the person's token for the audience an agent declares, and sends it on each AG-UI run.
Docker Agent `serve api` relays incoming headers to toolsets (`${headers.NAME}`); `serve ag-ui` does too in
la-fabrique's fork (docker/docker-agent#5181, not released yet).

## Options considered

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

- The assistant only works for a person signed in to the realm; tests call `/mcp` with Paul's token.
- Docker Agent is built from la-fabrique's fork until header forwarding is in a release.
- The model shows the assistant's tools checking tokens against Keycloak, and the chat sending the person's token to
  the assistant.
