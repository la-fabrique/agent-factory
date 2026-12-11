---
status: accepted
date: 2026-12-09
elements: [assistant, mcpToolsServer, toolRequests]
supersedes: null
superseded-by: null
---
# 0013. The assistant reads the requested tools

## Context

A tool already requested is not requested twice: when Paul's HR support agent needs payroll data that Marie already
requested as `donnees-paie` for `conges-paie`, `support-rh` must join that request. The assistant sees only the
validated MCP servers, which leave out the requested tools
([ADR 12](0012-a-requested-company-tool-is-a-companytool-without-a-toolset.md)): it cannot know that `donnees-paie` exists, and it
names the tool itself.

## Options considered

1. **A read-only factory MCP tool, `list_requested_tools`**, giving each requested tool's name, title, description,
   state and waiting agents.
   - Pro: the assistant matches the need against the requests by what they do, whatever name it would have chosen.
   - Con: one more tool in the assistant's toolset.
2. **Rely on the name**: `request_tool` answers "already requested" when the name exists.
   - Pro: nothing new.
   - Con: a real LLM does not reliably pick the same name (`paie-conges`, `donnees-paie`…): the request is duplicated.

## Decision

Option 1. At the tools step, the assistant reads the validated MCP servers and the requested tools. When a requested
tool serves the need, it tells Paul and adds his agent to that request with `request_tool`, which adds the agent to
those waiting for it; otherwise it offers Paul a new request.

```
assistant ──list_validated_mcp_servers──▶ factory-api ──▶ rh-documents, calendrier-equipe
assistant ──list_requested_tools────────▶ factory-api ──▶ donnees-paie (requested, conges-paie)
assistant ──request_tool donnees-paie, support-rh──▶ factory-api ──▶ needed by conges-paie, support-rh
```

## Consequences

- The assistant's factory toolset gains `list_requested_tools`, next to those of ADR 2 and `request_tool`.
- Joining an existing request makes the agent wait for that tool, as a new request does.
- The model shows that the assistant MCP tools read the tool requests as well as record them.
