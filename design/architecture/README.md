# Architecture

Overview, hypotheses, out of scope, accepted risks, open points and glossary of the agent factory.
Model: `workspace.json`, rendered in [workspace.html](workspace.html). Decisions: `decisions/`.
Hypotheses (H), out of scope (X), risks (R) and open points (P) are numbered continuously per category.

## Overview

Agent factory: Paul describes the wanted agent by chatting with an assistant, then tests it. Scope:
`design/vision.md`. Diagrams: [context](workspace.html#context), [containers](workspace.html#containers).

### Principles

- Every agent, assistant included, is a Docker Agent agent served over AG-UI and reached from the company's chat
  ([ADR 1](decisions/0001-every-agent-is-a-docker-agent-agent-over-ag-ui.md)).
- The assistant writes an agent only through the factory's MCP tools, and reads a git repository only through a
  company tool for git
  ([ADR 22](decisions/0022-the-assistant-reads-a-git-repository-through-a-company-tool-and-loads-the-agent-in-one-call.md)).
- The factory backs up an agent itself, without a model, to a git repository a platform admin declared, through a
  port to the git hosts
  ([ADR 23](decisions/0023-the-factory-backs-up-an-agent-to-a-configured-git-repository-through-a-git-host-port.md)).
- The company tools are `CompanyTool` resources of the agent registry, each prepared by the IT for some teams
  ([ADR 3](decisions/0003-a-company-tool-is-a-companytool-resource-of-the-agent-registry.md)); a definition is checked
  against those of its creator's teams, then by `docker agent run --dry-run`, before it is saved in the agent's workspace, one per agent, behind a
  storage port ([ADR 4](decisions/0004-definition-checked-before-it-is-saved.md)).
- The factory keeps the agents in its own PostgreSQL database; the agent deployer and the evaluator read the files of
  the agent they run there, through a versioned contract, and create them
  ([ADR 20](decisions/0020-the-agents-are-kept-in-postgresql-and-each-component-that-runs-one-creates-its-files.md)).
- The factory UI shows each agent's workspace read-only; only the assistant writes it
  ([ADR 8](decisions/0008-factory-ui-without-conversation.md)).
- In progress, draft, ready, published: only a definition a human declared ready is published
  ([ADR 5](decisions/0005-in-progress-draft-ready-published.md)).
- The factory hands the agent to the agent deployer of the company's runtime, which runs it (today in a hardened
  container, native tools allowed), from an image of its own, and declares it in the agent registry
  ([ADR 17](decisions/0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md),
  [ADR 21](decisions/0021-the-agent-deployer-keeps-the-image-the-published-agents-run-from.md),
  [ADR 6](decisions/0006-native-tools-in-hardened-container.md)).
- The chat reads the agents in the agent registry and calls each one with its token, kept in the vault
  ([ADR 17](decisions/0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md)).
- The LLM is set in Docker Agent's model configuration; each published agent gets its own LLM key
  ([ADR 7](decisions/0007-llm-configured-in-docker-agent-one-key-per-agent.md)).
- The access of a company tool is kept in the vault and given to the published agent when it starts
  ([ADR 12](decisions/0012-the-access-of-a-company-tool-is-kept-in-the-vault-and-given-to-the-agent-at-start.md)).
- The factory UI shows the agents and the company tools, without conversation
  ([ADR 8](decisions/0008-factory-ui-without-conversation.md)).

### Walkthrough: Paul creates and tests the HR support agent

This walkthrough has no dynamic view in the C4 model: it stays here.

```
 Paul        Chat          Assistant          Factory API         Agent registry   Produced agent
  │ "leave agent"            │                     │                    │                 │
  │──────────▶│─── AG-UI ───▶│                     │                    │                 │
  │◀──────────│◀─ questions ─│                     │                    │                 │
  │ answers   │              │── list_validated ──▶│── CompanyTool ────▶│                 │
  │──────────▶│─── AG-UI ───▶│── submit_agent_def ▶│ rules, dry-run     │                 │
  │◀─ reason ─│◀─────────────│◀── refusal + reason │                    │                 │
  │           │              │── resubmits ───────▶│ saves the draft    │                 │
  │ "ready"   │─── AG-UI ───▶│── declare_ready ───▶│ ready mark         │                 │
  │ "publish" │─── AG-UI ───▶│── publish_agent ───▶│── Agent, Deployment ▶│── container ─▶│
  │ question  │────────────────────────── AG-UI, agent token ─────────────────────────────▶│
  │◀──────────│◀────────────────────────────────────────────────────────────────── reply ──│
```

## Hypotheses to confirm

- **H1.** A few dozen published agents after one year: a single Docker host and one database are enough. Beyond a hundred, production (one running container per agent) and evaluation campaigns (LLM cost and quotas) need to be spread out.
- **H2.** Docker Sandboxes can host a long-lived AG-UI agent on a Linux server: `serve ag-ui` inside a sandbox ([P2](#open-points)), with no server API found (CLI only) and secrets kept in a user's keychain or config file.
- **H3.** The agent's whole workspace (definition, `AGENTS.md`, skills) travels as one OCI artifact of our own, which every deployer pulls: `docker agent share push` carries the YAML only, while `serve ag-ui` runs from an OCI reference. Until then, a deployer reads the version in the factory's database ([ADR 20](decisions/0020-the-agents-are-kept-in-postgresql-and-each-component-that-runs-one-creates-its-files.md)).
- **H4.** The IT enters and replaces the access of a company tool in OpenBao's web interface, signed in through Keycloak: rights were checked through the CLI only ([ADR 12](decisions/0012-the-access-of-a-company-tool-is-kept-in-the-vault-and-given-to-the-agent-at-start.md)).

## Out of scope

None for now.

## Accepted risks

- **R1.** MCP servers do not know which agent calls them ([ADR 3](decisions/0003-a-company-tool-is-a-companytool-resource-of-the-agent-registry.md), [ADR 6](decisions/0006-native-tools-in-hardened-container.md)): with `shell`, an agent can call any MCP server reachable on its network, beyond those of its definition.
- **R2.** A container isolates less than a VM ([ADR 6](decisions/0006-native-tools-in-hardened-container.md)): a kernel or Docker flaw reaches the host.
- **R3.** The prompt copied from the builder ([ADR 1](decisions/0001-every-agent-is-a-docker-agent-agent-over-ag-ui.md)) drifts from the original between two version upgrades.
- **R4.** The agent deployer reaches the Docker API's container and image endpoints through `docker-proxy` ([ADR 17](decisions/0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md)): a deployer flaw can create a container that mounts the host, pull any image or remove images.
- **R8.** A published agent holds the secrets of its tools ([exploration](explorations/tools-prepared-by-the-it.md)): a program it starts, such as `shell`, reads every value given at start, so a chat user can make the agent show them. It only gets the values of its own tools, and nothing but an egress proxy that adds them outside the agent would keep them out.

## Open points

- **P1.** Docker Agent's `--models-gateway`: is it enough to set the path to the LLM for all agents, instead of one `base_url` per model ([ADR 7](decisions/0007-llm-configured-in-docker-agent-one-key-per-agent.md))?
- **P2.** Move to Docker Sandboxes when `serve` supports them ([ADR 6](decisions/0006-native-tools-in-hardened-container.md)).
- **P3.** What Paul sees: the prompt, the YAML, or both.
- **P5.** The management API of the LLM key registry has no authentication, while the agent registry's requires a Keycloak token: how to expose it to the agent registry outside development ([ADR 7](decisions/0007-llm-configured-in-docker-agent-one-key-per-agent.md), [Agent Registry, ADR 2](https://github.com/la-fabrique/agent-registry/blob/main/design/architecture/decisions/0002-who-reads-and-changes-the-agent-registry.md))?
- **P8.** Paul's access to the evaluation assistant: in the builder's conversation (a Docker Agent sub-agent), or in a separate conversation opened on a published agent? To be settled on technical capabilities and UX.
- **P9.** The chat reaches each agent at the address of its deployment, plain http on the runtime network, while outside development only https is allowed. How does the chat get an https address for the agent ([Agent Registry, ADR 2](https://github.com/la-fabrique/agent-registry/blob/main/design/architecture/decisions/0002-who-reads-and-changes-the-agent-registry.md))?
- **P10.** Pulling the produced agent's image from a private image registry: how the agent deployer gets the credentials ([ADR 17](decisions/0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md), [ADR 21](decisions/0021-the-agent-deployer-keeps-the-image-the-published-agents-run-from.md))?
- **P11.** When the company rules are enforced: at submission, at publication, or both, as today ([ADR 4](decisions/0004-definition-checked-before-it-is-saved.md), [ADR 3](decisions/0003-a-company-tool-is-a-companytool-resource-of-the-agent-registry.md))?
- **P12.** Publication and agent states use the name rule and the folder layout: once the agent workspaces own them, do publication and states read them only through the workspaces ([ADR 4](decisions/0004-definition-checked-before-it-is-saved.md))?
- **P13.** Which workspace writes put a ready agent back to draft (the definition only, or any file), and which states come between draft and ready, such as an evaluation ([ADR 5](decisions/0005-in-progress-draft-ready-published.md))?
- **P16.** With one runtime per installation, an agent that requires a guarantee the installed deployer lacks (secret outside the agent, limited egress) cannot be published there: is that acceptable, or must every deployer keep these guarantees ([exploration](explorations/runtime-abstraction.md))?
- **P17.** The only right `platform-admin` has of its own is to declare the backup repositories and enter their access ([ADR 23](decisions/0023-the-factory-backs-up-an-agent-to-a-configured-git-repository-through-a-git-host-port.md)): no tool changes the assistant, the factory shows every agent to every agent creator, and it does not refuse an agent named after the assistant, whose publication would replace it. Where does a platform admin change the assistant and withdraw an agent ([ADR 16](decisions/0016-a-role-gives-a-right-on-the-platform-a-group-names-a-team.md))?
- **P19.** How a person of the IT gets a token for the agent registry and the vault outside development, where the password grant of the `company-tools-cli` client is not acceptable ([ADR 16](decisions/0016-a-role-gives-a-right-on-the-platform-a-group-names-a-team.md)).
- **P20.** The factory checks a definition with its own Docker Agent, and the agent runs on the deployer's: how do the two stay on compatible versions, beyond comparing the pinned commits by hand ([ADR 21](decisions/0021-the-agent-deployer-keeps-the-image-the-published-agents-run-from.md))?
- **P21.** The assistant loads an agent from a public git repository only: how does it read a private one, and who enters the access, which agent creators never see?
- **P22.** The assistant reads a git repository with a company tool for git ([ADR 22](decisions/0022-the-assistant-reads-a-git-repository-through-a-company-tool-and-loads-the-agent-in-one-call.md)): which MCP server of the MCP registry reads a folder of a branch of a public repository over https and itself refuses any other address, one inside the company's network included, how does a repository of the tests answer it over https inside the stack, and how does the assistant receive it, when a company tool is prepared for the agents of a team and the assistant runs outside the agent deployer?
- **P23.** The factory backs up an agent through a port to the git hosts, with GitHub as the first one ([ADR 23](decisions/0023-the-factory-backs-up-an-agent-to-a-configured-git-repository-through-a-git-host-port.md)): which git host answers like GitHub inside the test stack, and is the pull request required of every host or only of those that have one?

## Glossary

The words used across the vision, the roadmap, the epics and the architecture. Use them as written.

### People

| Term          | Meaning                                                                         |
| :------------ | :------------------------------------------------------------------------------ |
| Agent creator | Business expert who builds an agent by talking with the assistant (Paul).       |
| Business user | Employee who chats with the company's agents, with their own account (Marie).   |

### Products

| Term              | Meaning                                                                                |
| :---------------- | :------------------------------------------------------------------------------------- |
| Agent factory     | Checks, keeps and publishes agents, and shows the agents and the tools they can use.   |
| Assistant         | An agent among others, reached from the chat, that helps write and publish an agent.   |
| Chat              | The company's web chat, where a person talks with an agent.                            |
| Platform          | Where published agents run and are offered to the chat.                                |

### Agents

| Term             | Meaning                                                                                  |
| :--------------- | :--------------------------------------------------------------------------------------- |
| Produced agent   | An agent built with the assistant, as opposed to the assistant itself.                   |
| Agent definition | What an agent is and does: model, instruction, tools. Checked before it is kept.         |
| Agent workspace  | Everything the assistant writes for one agent, its definition included; Paul reads it.   |
| In progress      | State of an agent whose workspace exists, with no accepted definition yet.               |
| Draft            | State of an agent whose last definition was accepted but not declared ready.             |
| Ready            | State of an agent a human declared ready; only a ready agent can be published.           |
| Published        | State of an agent running on the platform, offered in the chat.                          |
| Declare ready    | A human's act, in the chat or the factory, that makes a draft ready.                     |
| Publish          | Run a ready agent on the platform and offer it in the chat.                              |
| Backup           | A copy of an agent's workspace on a branch of a git repository a platform admin declared.|
| Agent registry   | Lists the agents and the company tools, and deploys the published agents.                |
| LLM key registry | Knows each published agent's LLM key, by its hash, and the models it may call.            |

### Tools

| Term         | Meaning                                                                          |
| :----------- | :------------------------------------------------------------------------------- |
| Company tool | What the IT prepares for some teams so their agents act or read data, e.g. "Leave balances": a name, a toolset, its access. Creators read "tool". A `CompanyTool` of the agent registry. |
| Requested company tool | A company tool a creator asked for and the IT has not prepared yet. |
| Toolset      | A block of a Docker Agent definition that gives an agent functions to call; never called a tool. |
| Built-in tool | A Docker Agent toolset that needs no access, such as `think` or `filesystem`: open to every agent. |
| MCP server   | A server reached over MCP; a company tool whose toolset is of type `mcp` gives one. |
| Access       | The values a company tool needs, such as a key or an address; the IT enters them in the vault. |
| Team         | A group of the company's identity provider; a company tool's teams say who may build with it. |
| Resource     | What an agent uses and the IT prepares: a company tool, with its access. The word of the roles. |

### Rights

| Term  | Meaning                                                                                          |
| :---- | :----------------------------------------------------------------------------------------------- |
| Role  | What its holder may do on the platform, named `<entity>-<level>`; the platform sets the list.    |
| Level | `viewer`, `editor` or `admin`, each holding the one below.                                       |
| Group | A team of the company, never a right; the company sets the list.                                 |

### Design

| Term          | Meaning                                                                                     |
| :------------ | :------------------------------------------------------------------------------------------ |
| Epic          | A set of scenarios around one need, in `design/epics/<epic>/`, with its sheet.              |
| Milestone     | A demo in the roadmap, reached when all its epics are `done`.                               |
| Journey       | A demo that crosses several products.                                                       |
| Business rule | A rule an epic enforces; each one is a `Rule:` in the features.                             |
| Open question | A point the epic leaves undecided.                                                          |
| Out of scope  | What a vision, an epic or a decision deliberately leaves out.                               |
