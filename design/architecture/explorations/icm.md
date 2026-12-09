# Exploration: ICM for building agents

Status: in progress. Not a decision: a decision that comes out of it becomes an ADR.

## Question

Can, or should, the assistant use ICM so that a human validates intermediate steps while an agent is built?

Two phases:

1. **Now**: ICM as the assistant's method to build an agent.
2. **Later**: the produced agent itself as an ICM workspace (a possible output format), if phase 1 proves useful.

## ICM in short

Sources: [paper](https://arxiv.org/html/2603.16021v2),
[icm-architect](https://github.com/RinDig/icm-architect),
[workspace-builder](https://github.com/RinDig/Interpretable-Context-Methodology/tree/main/workspaces/workspace-builder).

- A workspace is a folder; each stage is a numbered folder with a contract (`CONTEXT.md`: inputs, process, outputs).
- A stage writes its result in its `output/`; the next stage reads it. Each stage loads only the context it needs.
- Every output is an edit surface: a human reads or fixes it before the next stage runs.
- No framework, no server: the folder structure is the orchestration.
- Evidence is weak: informal reports from a 52-member community, no comparison, one model family.

## Today

The human validates only after the whole definition exists:

```
Paul ──chat──▶ assistant ──questions──▶ … ──▶ full YAML ──▶ Draft ──Paul──▶ Ready ──▶ Published
                       (nothing validated in between)      human check ▲
```

## Phase 1: the assistant builds in an ICM workspace

The agent folder in the volume (`<name>/<name>.yaml`) becomes a workspace; the YAML is the last stage's output.

```
support-rh/
├── CONTEXT.md                            routing: which stage, what to load
├── stages/
│   ├── 01-need/output/need.md            ◀── Paul reads / fixes (link from the chat to the factory)
│   ├── 02-tools/output/tools.md          ◀── validated tools chosen, refusals explained
│   ├── 03-instructions/output/prompt.md  ◀── Paul adjusts tone, rules
│   └── 04-definition/output/support-rh.yaml ──▶ Draft ──▶ Ready ──▶ Published
└── references/                           Paul's documents, example questions (future evaluation)
```

Example: Paul writes "leave agent". The assistant writes `need.md` and answers "here is the need I understood:
[fix] or OK?". Paul adds "RTT too" through the link. Stage 02 reads the fixed `need.md` and offers `rh-documents`.

Gains:

- Paul fixes a misunderstanding early, before tools and prompt are built on it.
- Evolving an agent starts from why it is built this way (`need.md`, `prompt.md`), not from the YAML alone.
- workspace-builder's stages (discovery → mapping → scaffolding → validation) are a model for our stage contracts.

Costs and impacts:

- Each mandatory stop slows Paul down, against "an agent in minutes".
- The assistant already has the native `shell` and `filesystem` toolsets, but is told not to write files: only
  `submit_agent_definition` saves ([ADR 2](../decisions/0002-the-assistant-acts-only-through-factory-mcp-tools.md)).
  It needs a workspace the factory also sees.
- [ADR 10](../decisions/0010-factory-ui-without-conversation.md): the factory UI must let Paul edit a stage file.

### ICM mapped to Docker Agent native capabilities

Docker Agent v1.167.0 covers ICM without anything to build on the runtime side:

| ICM                         | Docker Agent native                                   | Docs page                                         |
| :-------------------------- | :---------------------------------------------------- | :------------------------------------------------ |
| Entry file, routing         | `add_prompt_files: [AGENTS.md]`, `instruction_file`   | [Agents](https://docs.docker.com/ai/docker-agent/configuration/agents/) |
| Stage contract              | a skill per stage (`SKILL.md`, Agent Skills format)   | [Skills](https://docs.docker.com/ai/docker-agent/features/skills/) |
| Stage output, edit surface  | `filesystem` toolset                                  | [Tools](https://docs.docker.com/ai/docker-agent/configuration/tools/) |
| Progress through stages     | `todo` or `tasks` toolset                             | [Tools](https://docs.docker.com/ai/docker-agent/configuration/tools/) |
| Human stop                  | a chat turn, or `user_prompt` (elicitation)           | [User prompt](https://docs.docker.com/ai/docker-agent/tools/user-prompt/) |
| Automatic check of a stage  | `post_tool_use` hook, `script` toolset                | [Hooks](https://docs.docker.com/ai/docker-agent/configuration/hooks/) |
| Reference material          | files in `references/`, `rag` toolset when large      | [RAG](https://docs.docker.com/ai/docker-agent/tools/rag/) |
| Examples to check the agent | `docker agent eval` on `evals/`                       | [Evaluation](https://docs.docker.com/ai/docker-agent/features/evaluation/) |

Choices:

- One assistant agent with one skill per stage, not a sub-agent per stage: `force_handoff` chains exist
  ([Multi-agent](https://docs.docker.com/ai/docker-agent/concepts/multi-agent/)) but add agents for no gain here.
- To check: whether the company's chat, over AG-UI, handles `user_prompt` elicitation. If not, a stop is a chat turn.
- `docker agent eval` runs in containers: the assistant cannot run it from its own sandbox without a runtime.

## Prerequisites, whatever the method

Each one is needed even without ICM, and is a candidate epic:

| Prerequisite                                              | Why, even without ICM                          | Product |
| :-------------------------------------------------------- | :--------------------------------------------- | :------ |
| A persistent workspace per agent, shared assistant ↔ factory | skills, references, examples need a place      | Factory |
| The assistant's instructions as files and skills          | the inline prompt grows; skills keep it scoped | Builder |
| Paul opens a workspace file (read-only) from a chat link  | Paul checks what the assistant wrote           | Factory |
| Paul's examples stored and run as evals                   | vision: "evaluate" before publishing           | Factory |
| The workspace is versioned                                | vision: "evolve", compare with the old version | Factory |

## The agent workspace (first prerequisite)

Needs: Paul sees it in the factory; its storage is abstract (file system now, maybe S3 later).

Settled:

- **The assistant reaches it through the factory**: factory MCP tools, factory-api behind a storage port with one
  adapter per storage. Paul (factory UI) and the assistant (chat) write through the same path, with the same checks.
- Two kinds of content: the builder's skills (its method, fixed, shipped in the assistant's image, read natively by
  Docker Agent) and the target agent's workspace (changes on each build, behind the storage port).

```
assistant ──write_workspace_file (MCP)──▶ factory-api ──storage port──▶ file system │ S3
factory UI ──read / write──────────────▶ factory-api
```

- **Only the assistant writes the workspace**; the factory UI shows it read-only (tree and file content). Editing by
  Paul in the factory: a later epic, if needed.
- **The builder's skills set the structure, not the factory**: factory-api stores any safe relative path (no `..`,
  size limit); the YAML is written only through `submit_agent_definition`, with its checks; Docker Agent's names
  (`AGENTS.md`, `.agents/skills/`) are kept. A new stage changes the skills, not the factory.
- **The workspace is the agent**: the YAML is one of its files; Draft and Ready apply to the workspace
  ([ADR 5](../decisions/0005-in-progress-draft-ready-published.md) to supersede).
- **New state In progress, before Draft**: the workspace exists from the assistant's first write, with no YAML yet;
  Paul follows it in the factory. An abandoned workspace stays In progress; deleting an agent is a roadmap epic
  ("Delete an agent", F5).
- **Name: a fixed slug**, proposed by the assistant from the need, confirmed by Paul, given when the workspace is
  created. factory-api normalizes it with a library (accents, case, spaces; e.g. `@sindresorhus/slugify`), checks
  the current rule (`definition-name.ts`) and refuses a name already taken, with a suggestion. No renaming.
- **Shared vs per-task**: the workspace holds what makes the agent, shared by all its users, changed only through the
  factory. Data a published agent produces for a task (Jean-Michel's video 1, Hubert's videos 2 and 3) is another
  notion, per task or per person: phase 2.

```
workspace "video-maker" (shared, factory) ──published, read-only──▶ container
                                                                     ├──▶ task space: video 1 (Jean-Michel)
                                                                     └──▶ task space: videos 2, 3 (Hubert)
```

What Docker Agent supports natively:

- Shared part: yes, if the published container's working directory is the workspace (`--working-dir`).
  `instruction_file` resolves next to the YAML; `add_prompt_files` (`AGENTS.md`) and project skills
  (`.agents/skills/`) resolve from the working directory
  ([Agents](https://docs.docker.com/ai/docker-agent/configuration/agents/),
  [Skills](https://docs.docker.com/ai/docker-agent/features/skills/)). So the workspace follows these names
  (`AGENTS.md` rather than ICM's `CONTEXT.md`).
- Read-only: not a Docker Agent feature; the container mounts the workspace read-only.
- Per-task part: each served session has a `working_dir`, confined by `--session-workingdir-root`
  ([API server](https://docs.docker.com/ai/docker-agent/features/api-server/)). Not documented: a fresh directory per
  session, and setting it over AG-UI. To check in phase 2.
- An agent that learns while running (memory across tasks) is neither shared nor per-task: phase 2.

## Phase 2: the produced agent as an ICM workspace

To explore after phase 1. To check first: what Docker Agent supports natively (skills, context files), with its
documentation page.

## Open questions

- Which stages are mandatory stops, and which are only editable?
- Is the workspace versioned (git), to support evolving a published agent?
