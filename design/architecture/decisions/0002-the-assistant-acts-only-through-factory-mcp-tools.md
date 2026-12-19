---
status: superseded
date: 2026-12-03
elements: [assistant, mcpToolsServer, factoryApi, agentWorkspaces]
supersedes: null
superseded-by: "0027"
---
# 0002. The assistant acts only through the factory's MCP tools

## Context

The assistant writes a definition, but only a definition that follows the company rules may be kept or published.
Before it, the assistant writes what it understood at each step, which Paul reads in the factory. The assistant is an
LLM: what it writes to its own disk proves nothing, and the factory does not see it. Docker Agent agents call remote
tools over MCP.

## Options considered

- **The assistant writes the YAML file, the factory watches the folder**: no API, but nothing stops an unchecked file,
  and the assistant cannot get the refusal's reason.
- **MCP tools served by the factory API** (streamable HTTP): every write goes through a check, and a refusal returns
  its reason to the assistant, which fixes the definition and submits again.
- **The assistant writes the agent's workspace with its native `filesystem` tool, on a shared mount**: no tool to
  write, but the storage must then be a mounted file system, and the name and path rules are not enforced.

## Decision

The factory API serves the assistant's only `mcp` toolset:

- `list_validated_mcp_servers`: the MCP servers a produced agent may use;
- `start_agent`: creates the agent's workspace under the name Paul confirmed, or returns why the name is refused;
- `write_workspace_file`: writes a file of the agent's workspace, except its definition, and returns its address in
  the factory UI, which the assistant gives Paul;
- `submit_agent_definition`: checks a definition and saves it as a draft, or returns why it is refused;
- `declare_agent_ready`: only when Paul says so;
- `publish_agent`: publishes a ready agent.

```
assistant ──start_agent──────────────▶ factory-api ──▶ support-rh in progress
assistant ──write_workspace_file─────▶ factory-api ──▶ support-rh/need.md
assistant ──submit_agent_definition──▶ factory-api ──▶ refused: "payroll is not a validated MCP server"
assistant ──submit_agent_definition──▶ factory-api ──▶ saved as draft support-rh
```

## Consequences

- Only the factory API writes an agent's workspace: every saved definition has passed the checks, and the storage
  can change without the assistant knowing.
- The assistant sees the validated MCP servers but cannot call them.
- When the factory API is down, the assistant can still chat but can save nothing.
