# Docker Agent capabilities for autonomous agents

What Docker Agent offers to an agent that runs alone in a container and answers over the network, and how each
capability receives the variables and secrets it needs. Read from the documentation of the pinned commit
(`334966ca`); "code" marks what only the source says. Capabilities that need a developer at a terminal or in an
editor are listed at the end, and left out.

Pages are under <https://docs.docker.com/ai/docker-agent/>; the last column gives the path.

## Built-in tools

A tool that takes access carries it in the listed fields, which accept `${env.VAR}`.

| Tool | `type` | Fields that carry access | Limits for an autonomous agent | Page |
| :--- | :--- | :--- | :--- | :--- |
| API | `api` | `api_config.endpoint`, `api_config.headers` | A call other than GET needs an allow rule | `tools/api/` |
| OpenAPI | `openapi` | `url`, `headers` | | `tools/openapi/` |
| MCP, remote | `mcp` + `remote` | `remote.headers`; `remote.url` (code) | Header access only: OAuth needs a browser | `tools/mcp/` |
| MCP, local | `mcp` + `command` | `env` | No expansion in `command` and `args` (code) | `tools/mcp/` |
| MCP, Docker catalog | `mcp` + `ref: docker:…` | `env`, secrets by name (code) | Needs the Docker MCP gateway in the container, not verified | `tools/mcp/` |
| MCP Catalog | `mcp_catalog` | none | Only servers without access: those with an API key are excluded, OAuth needs a human | `tools/mcp-catalog/` |
| Fetch | `fetch` | `headers` | GET only | `tools/fetch/` |
| Webhook | `webhook` | `webhook_config.url`, `webhook_config.headers` | | `tools/webhook/` |
| A2A | `a2a` | `headers` | `url` is not expanded (code); headers are not sent to read the agent card | `tools/a2a/` |
| Shell | `shell` | `env` | Needs allow rules or a permissive safety mode | `tools/shell/` |
| Script | `script` | `env`, `shell.<name>.env` | The per-script `env` reads the OS environment only | `tools/script/` |
| Background Jobs | `background_jobs` | `env` | | `tools/background-jobs/` |
| LSP | `lsp` | `env` | Only useful on code; no expansion in `args` (code) | `tools/lsp/` |
| RAG | `rag` | the model's API key | | `tools/rag/` |
| Model Picker | `model_picker` | the model's API key | | `tools/model-picker/` |
| User Prompt | `user_prompt` | none | The chat must implement elicitation | `tools/user-prompt/` |
| Scheduler | `scheduler` | none | Schedules are lost when the agent stops | `tools/scheduler/` |
| Memory | `memory` | none (`path`) | | `tools/memory/` |
| Tasks | `tasks` | none (`path`) | | `tools/tasks/` |
| File | `file` | none | | `tools/file/` |
| Filesystem | `filesystem` | none | | `tools/filesystem/` |
| Git | `git` | none | Read-only | `tools/git/` |
| Background Agents | `background_agents` | none | A call that would ask a human is denied | `tools/background-agents/` |
| Transfer Task | `transfer_task` | none | | `tools/transfer-task/` |
| Handoff | `handoffs:` on the agent | none | | `tools/handoff/` |

No access and no limit: Environment (`environment`), Date and Time (`datetime`), Calculator (`calculator`), Random
(`random`), Think (`think`), Plan (`plan`), Todo (`todo`), Session Context (`session_context`); each has its page
under `tools/`.

## Features

| Feature | What it gives an autonomous agent | Access it takes | Page |
| :--- | :--- | :--- | :--- |
| AG-UI Protocol | The chat endpoint the platform uses; credential forms and the MCP OAuth flow are always declined | `--auth-token` | `features/ag-ui/` |
| API Server | Native REST API, with more control; the only server that fills `${headers.NAME}` (code) | `--auth-token` | `features/api-server/` |
| Chat Server | OpenAI-compatible endpoint; no tool approval, no runtime events | `--api-key-env` | `features/chat-server/` |
| A2A Protocol | The agent called by other agents; early support | `--auth-token` | `features/a2a/` |
| MCP Mode | The agent offered as an MCP tool | `--auth-token` | `features/mcp-mode/` |
| Remote MCP Servers | Tools over streamable HTTP, with a static token in `remote.headers` | `${env.VAR}` in headers | `features/remote-mcp/` |
| Sessions | Conversations kept in a SQLite file | none | `features/sessions/` |
| Evaluation | Replays recorded sessions in containers and scores them; the host environment is not forwarded | `-e NAME`, `--env-from-file` | `features/evaluation/` |
| Skills | Instructions loaded on demand | `GITHUB_TOKEN` for remote sources | `features/skills/` |
| Code Mode | One script chains several tool calls | none | `features/code-mode/` |
| CLI Reference | `serve *`, `run --exec`, `eval`, `--safety`, `--env-from-file` | | `features/cli/` |

Configuration and guides worth knowing: `configuration/permissions/` (safety modes, allow and deny rules),
`configuration/hooks/` (commands around a tool call, to audit or refuse it), `configuration/budget/` (cost, tokens and
time per run), `configuration/structured-output/`, `configuration/routing/`, `configuration/evaluators/`,
`guides/secrets/`, `guides/headless/`.

## One way to give variables and secrets

The agent's definition names a variable, `${env.PAYROLL_API_KEY}`; its value is given when the agent starts. This
covers every tool of the first table that carries access.

```
 definition                          at start                       on each call
 api_config:                         PAYROLL_API_KEY=…  ──▶ agent ──▶ Authorization: Bearer <value>
   headers:                          (environment, or a file
     Authorization:                   in /run/secrets/)
       Bearer ${env.PAYROLL_API_KEY}
```

- A value is looked up in this order: OS environment, files in `/run/secrets/`, env file, then desktop sources; the
  first that has it wins (`guides/secrets/`).
- Expansion is per field, not across the whole file (`configuration/overview/`): headers, URLs and endpoints of the
  tools above, `env` values, paths, `instruction`, the model's `model` and `base_url`.
- An unset variable stops the agent from loading when it is in an `env` value; in a header it becomes empty, silently.

What it does not cover:

- OAuth, for a remote MCP server or a server of the MCP Catalog: it needs a human in a browser, and the client secret
  is not expanded (code).
- A local program that takes its secret only as an argument: `args` is not expanded; a wrapper script that reads the
  environment is needed.
- The agent card of an A2A agent protected by a token.

## The agent holds what it is given

- A value given at start is in the agent's process. A program started by Shell, Script, Background Jobs, local MCP or
  LSP inherits the whole environment, `env` only adds to it: an agent that has Shell can read every secret given as
  an environment variable, and every file in `/run/secrets/`.
- `redact_secrets`, on by default, removes detected secrets from tool arguments, messages and tool outputs; the
  documentation calls it a second line of defence, with misses.
- Only `--sandbox` (the `sbx` CLI) keeps a credential out, by adding it at its proxy, and only for `docker agent
  run`: not for an agent served over AG-UI (`configuration/sandbox/`).
- `${headers.NAME}` takes a header from the caller's request instead of the environment, under the API Server only.

## Left out

Need a human at a terminal, a desktop or an editor: Terminal UI, Kanban Board, Snapshots, Coding Harnesses, ACP, and
the Open URL tool. The durable runtime guides apply to the Go SDK only.
