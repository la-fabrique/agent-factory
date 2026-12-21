---
status: accepted
date: 2026-12-21
elements: [appLinks, restApi, factoryUi, platformAdmin]
supersedes: null
superseded-by: null
---
# 0018. Links to other apps, served by the factory API per group

## Context

A company installs other apps beside the factory, such as an observability tool for its agents, and wants them in the
factory's menu. Some are for a team only: the observability tool is for the IT, not for every agent creator. The chat
already reads such a list, with the groups each link is meant for.

## Options considered

- **In `/config.json` of the factory UI**, beside the evaluator's address: no change of the API, but the file is read
  without a token: anyone reads every address, and the groups would only hide a link in the page.
- **By the factory API, from a file of the deployment**: the API already reads the person's groups in their token; it
  needs a file mounted in its container.

## Decision

factory-api reads the list once at start, from the JSON file `APP_LINKS_FILE` names, in the chat's format: a deployment
writes it once. `GET /api/settings` gives each person the links without groups and those of their groups, never the
groups. A faulty link stops the start: an address that is not `http` or `https`, or an unknown field, since a misspelled
`groups` would show the link to everyone.

```
Alice (group it)              ──▶ menu: chat, evaluator, Intranet, Agent monitoring
Paul  (group human-resources) ──▶ menu: chat, evaluator, Intranet
Jean  (group it, tool requests only) ──▶ menu: chat, Intranet, Agent monitoring
```

## Consequences

- A change of the list needs a restart of factory-api.
- `GET /api/settings` also answers a `resource-admin`: without `agent-editor`, they see their links beside the tool
  requests. A person with the "reserved" page gets no link.
- Hiding a link protects nothing: each app checks its own users.
