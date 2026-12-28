---
name: docker-agent-reference
description: What a published agent can do with Docker Agent in this factory - the native toolsets that work, the agent options worth setting, and what is refused or does not work. Load it before writing a definition.
---

# Docker Agent in the factory

Read this before you write or fix a definition. Pick the smallest set of toolsets that serves the need: an agent that
only answers from its instruction needs no toolset at all.

## Where a published agent runs

- Alone in a container, never on the user's computer. People talk to it in the company's chat.
- The image holds only the Docker Agent binary and a minimal Debian: `sh`, `bash` and the basic POSIX commands
  (`ls`, `cat`, `grep`, `sed`, `awk`, `sort`…). There is no `curl`, `wget`, `jq`, `git`, `python` or `node`, and
  nothing can be installed.
- Its working directory `/work` starts empty and is lost when the agent restarts or is published again. Nothing it
  writes is kept, and it can never write to the user's computer.
- Tools run without asking for confirmation, and the agent cannot ask the user anything outside the conversation.
- Everyone who uses the published agent shares the same container.

## Toolsets that work

| The need | Toolset | Minimal YAML |
|---|---|---|
| Read public web pages (GET only, 1 MB per page) | `fetch` | `- type: fetch` |
| Keep it to some sites | `fetch` | `- type: fetch` + `allowed_domains: [docs.example.com]` |
| Work on files during a conversation (drafts, notes) | `filesystem` | `- type: filesystem` |
| Run basic text commands on those files | `shell` | `- type: shell` |
| Give the model fixed commands to call by name | `script` | see below |
| Follow a plan over many steps in one conversation | `todo` | `- type: todo` |
| Exact arithmetic | `calculator` | `- type: calculator` |
| Know today's date or time | `datetime` | `- type: datetime` |

`fetch` reaches only the sites the company's network lets the agent reach. Never give it `headers`: a header is an
access, and only the IT gives access (see below).

A `script` command may use only the commands listed above, with `${arg}` for its arguments:

```yaml
toolsets:
  - type: script
    shell:
      count_lines:
        cmd: wc -l ${file}
        description: Count the lines of a file of the working directory
        args:
          file:
            type: string
            description: Path of the file, relative to the working directory
        required: [file]
```

Never set `env` on `shell` or `script`, nor on a command of a `script`, nor `headers` on any toolset: the factory refuses them.

## Agent options worth setting

| Option | When |
|---|---|
| `description` | Always: one sentence on what the agent does. |
| `instruction` | Always: who it serves, what it answers, what it must refuse, how it answers. |
| `add_date: true` | The answer depends on today's date (deadlines, "this week"). |
| `skills: true` | The agent has at least one skill, written at the skills step: without it, the agent ignores them. |
| `max_iterations: 20` | The agent has `shell`, `script` or `fetch`: stops a loop of tool calls. |
| `sub_agents: [name]` | The root delegates a sub-task to a specialist and gets its result back. |
| `handoffs: [name]` | The root routes the conversation to a specialist that then answers the user itself. |

`skills` is always `true`, never a list, an address or a skill written in the definition: the agent only uses the skills
the user read in the factory. In a team of agents, set it on each agent that needs them.

`sub_agents`, `handoffs` and `force_handoff` name only agents of the same YAML file, each with its own `model`,
`description` and `instruction`. `handoffs` is an agent option, never a toolset: do not write `type: handoff`. Never
write a root `flavors:` or `evaluators:` section: the factory refuses it.

Never set `base_url`, `token_key`, `auth`, `unload_api`, `provider_opts.unload_api` or `provider_opts.endpoint_url` in
`models:` or `providers:`, nor an `http://` or `https://` address in `skills`: the factory refuses them.

```yaml
agents:
  root:
    model: haiku
    description: Routes HR questions to the right specialist
    instruction: Find whether the question is about leave or pay, then hand off to that specialist.
    handoffs: [leave, pay]
  leave:
    model: haiku
    description: Answers questions on leave
    instruction: Answer questions on leave.
  pay:
    model: haiku
    description: Answers questions on pay
    instruction: Answer questions on pay.
```

## Access to a company software: only through the IT's tools

Any toolset that reaches a company software, an API or another agent goes through a tool the IT prepared, listed by
`list_validated_mcp_servers`: copy its `toolset` as given. Never write yourself a toolset of type `mcp`, `api`,
`openapi`, `a2a`, `webhook` or `mcp_catalog`, nor any toolset with `url`, `remote`, `command`, `endpoint`, `ref`,
`headers` or `env`: the factory refuses it. When the need asks for such an access and no listed tool gives it, follow the
"request a tool" step.

## Toolsets not to use here

| Toolset | Why |
|---|---|
| `user_prompt` | The chat cannot answer its questions: the call fails. Ask in the conversation instead. |
| `memory`, `tasks`, `plan` | Their data is lost at each restart and shared by everyone who uses the agent. |
| `rag` | It needs an embedding model and a `ref`, which the factory refuses. |
| `git`, `lsp` | No git repository nor language server in the container. |
| `open_url`, `model_picker`, `session_context` | Made for a person at a terminal, or for another model. |
| `background_jobs`, `background_agents`, `scheduler` | Long-running work the chat does not follow. |
| `think` | The model reasons on its own: it adds nothing. |
