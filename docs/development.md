# Developer guide

Agent factory: you chat with an assistant agent, which writes the Docker Agent YAML of a new agent and runs it in
a container. Scope: `design/vision.md`.

| Folder | Content |
|---|---|
| `design/` | vision, roadmap, epics (`epics/<epic>/`: epic sheet and Cucumber scenarios, in English) |
| `design/architecture/` | C4 model (`workspace.json`, diagrams `workspace.html`, plugin `c4-architecture`), ADRs (`decisions/`) |
| `docs/demo/` | demo walkthroughs |
| `packages/` | one folder per package, archetype in `packages/archetypes.json` |
| `scripts/` | architecture checks, specs, Claude Code hooks |

## Packages

| Package | Role |
|---|---|
| `factory-api` | API for conversations and for reading the factory (agents and their state, company tools of the creator's teams and of each agent, link to the chat), MCP tools (validated catalog, definition submission, "ready" declaration, tool request, publication), tool requests, Docker Agent dry-run; gives an evaluator the agent to evaluate and keeps the last result it gives; backs an agent up to a git repository |
| `factory-builder-agent` | assistant agent (Docker Agent YAML, served with `serve ag-ui`), declared to the agent registry on its External runtime (`agent-registry.yaml`); its token is in OpenBao at `agent-tokens/factory-builder-agent`, and its opening message makes it speak first in each new chat conversation |
| `factory-ui` | factory console (English and French): home page, Agents page (state, waiting and blocked marks, "Declare ready", "Delete", link to the chat), "Create a new agent" on both, leading to a page that offers the assistant in the chat and "Load an agent" from a repository, "Back up" on an agent's page, page of the backup repositories for a platform administrator, tools page (the company tools of Paul's teams, each with the agents that use it, and the requested tools: description, state), Tools section on an agent's page; `@e2e` scenarios in `e2e/` (playwright-bdd) |
| `dev-llm-proxy` | mock of Anthropic's Messages API, driven by scenario (tests and development only) |
| `landing` | public website (static HTML, published on GitHub Pages: https://la-fabrique.github.io/agent-factory/) |
| `dev-registry-llm-key` | simulated LLM key registry (`llm.apiKey`), contract `design/architecture/contracts/llm-key-registry.openapi.yaml`, development only |
| `dev-agent-deployer` | simulated agent deployer, contract `design/architecture/contracts/agent-deployer.openapi.yaml`: declares the published agents in the agent registry and runs none; refuses a request that breaks the contract, and tells what the factory asked for (`GET /requests`); scenarios only (`compose.test.yml`), `stack:up` runs the real one |
| `dev-git-host` | simulated git host: the repositories of the company, over https with a certificate made at start, behind the part of GitHub's API the factory calls; scenarios only (`compose.test.yml`) |
| `dev-test-agent` | API scenarios of the epics (Cucumber); stands in for the chat (agents from the registry, tokens from OpenBao, AG-UI); before each scenario, has the deployer withdraw the published agents, empties the factory's database and removes the repositories of the simulated git host; enters the access of the backup repositories in the vault as `alice` |

The agent registry is Agent Registry, a product of its own (https://github.com/la-fabrique/agent-registry): the stack
runs its released image (`agent-registry` service of `compose.yml`, version pinned there), a catalog that runs no agent
and gives the chat the address each agent answers at. The optional evaluator lives in the agent-evaluator repository:
the stack of this one runs none.

The chat where people talk with the agents is [Agent Chat](https://github.com/la-fabrique/agent-chat), outside this
repository: it reads the agents and their AG-UI address from the agent registry. `compose.dev.yml` runs its published
images (`chat-api`, `chat-ui`, pinned release) on http://localhost:5175, wired to the development Keycloak, PostgreSQL,
OpenBao and agent registry. They are in the `chat` Compose profile: `stack:up` starts them, the scenario runs do not
(`dev-test-agent` stands in for the chat). To read their logs: `docker compose --profile chat logs chat-api`.

### Who sees what (development realm `agents`)

Each person signs in with their username as password. The chat offers an agent only to the members of the groups
of its `la-fabrique.github.io/groups` annotation (to everyone without it) who hold one of the realm roles of its
`la-fabrique.github.io/roles` annotation (to any role without it). It shows the link to the factory (`chat-app-links`
config, labels in `chat-company-locale-*`) to everyone, as it reserves a link by group only: the factory API answers
403 to a person without the role `agent-editor`, and the factory shows that person one page saying it is reserved for
the agent creators. A person of the IT (`resource-admin`) gets the tool requests, with the links to the chat and to the
other apps.

| Person | Group | Role | Sees in the chat |
|---|---|---|---|
| `paul` | `human-resources` | `agent-editor` | the assistant, the agents for everyone or `human-resources` |
| `julie` | `sales` | `agent-editor` | the assistant, the agents for everyone; no company tool |
| `marie`, `jeanne` | `human-resources` | none | the agents for `human-resources` or everyone |
| `jean` | `it` | `resource-admin` | every agent |
| `alice` | `it` | `platform-admin` | every agent |

### Roles of the platform

A realm role says what its holder may do on the platform; a group only names a team of the company, hence on which
objects the role applies. A person's role is named `<entity>-<level>`: the entity is an agent, a resource (a company
tool, with its access) or the platform; the level is `viewer`, `editor` or `admin`, each holding the one below.

| Role | Held by | Right | Status |
|---|---|---|---|
| `agent-publisher` | services | call the deployer and the evaluator; holds `resource-editor` | in place, as a composite of `resource-editor` |
| `resource-editor` | services, through `agent-publisher` | change every resource of the agent registry, see every agent | in place |
| `agent-editor` | agent creators | use the assistant and the factory: create, evaluate, publish and delete agents | in place |
| `resource-admin` | people of the IT | prepare the company tools: declare and withdraw them, choose their teams, enter their access; in the agent registry, the rights of `resource-editor` and the secrets | in place |
| `platform-admin` | people who maintain the platform | change the assistant, see and withdraw any agent; configure the repositories of the backups and enter their access; holds the two roles above | in place for the backups, as a composite of the two roles above; nothing else gives it a right of its own yet |
| `agent-viewer`, `agent-admin`, `resource-viewer` | nobody | none: names kept for a later need | kept for later |

Any change to these roles is reported here. Who reads them:

| Where | Rule |
|---|---|
| agent registry | an agent annotated `la-fabrique.github.io/roles` is listed only to the holders of one of these roles, on top of the rule of its groups: the assistant carries `agent-editor` and no group; a `resource-editor` applies and deletes every resource and sees every agent; a `resource-admin` does the same and reads the secrets. The roles are read in the claim `AGENT_REGISTRY_OIDC_ROLES_CLAIM` names (`realm_access.roles` behind Keycloak) |
| factory-api | `/api` and `/mcp` answer 403 to a token without `agent-editor`; the tool requests (`/api/tool-requests`) and the settings (`/api/settings`) also answer a token with `resource-admin`; configuring or withdrawing a repository of the backups (`PUT` and `DELETE /api/backup-repositories/<name>`) takes `platform-admin` |
| factory-ui | reads the roles of the same token: the whole factory with `agent-editor`, the page of the backup repositories with `platform-admin` on top, the tool requests and the links to the chat and the other apps with `resource-admin`, a "reserved" page otherwise |
| OpenBao | a Keycloak token issued for the vault that carries `resource-admin` signs in (`auth/jwt`, role `resource-admin`) and writes or removes the access of the company tools, without reading it; one that carries `platform-admin` does the same for the repositories of the backups (role `platform-admin`) |

A person of the IT has no web app yet: in development, the public client `company-tools-cli` gives them a token
against their password, for the agent registry (scope `agent-registry`) or the vault (scope `openbao`).

The agent registry requires a Keycloak token on every call (audience `agent-registry`). The chat exchanges the
person's token for it; factory-api gets one by client credentials with its client `factory-api`, the agent deployer
with its client `agent-deployer`, and `scripts/agent-runtime.sh` with `agent-publisher` to declare the assistant: all
hold the realm role `agent-publisher`, and through it `resource-editor`, which applies, deletes and sees every agent. The script prepares the company
tools as `jean`, with his `resource-admin` role. The agent deployer requires a token with that role for
the audience `agent-deployer` (optional scope of `factory-api` and `agent-publisher`). `dev-test-agent` reads the
registry as a person (`paul` by default) or as `agent-publisher`, prepares the company tools as `jean`, and calls the
deployer as `agent-publisher`.

factory-api requires the person's token on `/api` and on the assistant's tools (`/mcp`), audience `factory-api`, with
the realm role `agent-editor`. The
factory UI gets it through its client `factory-ui`, from the identity server its container is given at start:
`OIDC_AUTHORITY` (required) and `OIDC_CLIENT_ID` (`factory-ui` by default), written into `/config.json` beside
`EVALUATOR_UI_URL`; the Vite server serves the development realm without them. The assistant declares `la-fabrique.github.io/person-audience:
factory-api`: the chat exchanges the person's token for the `factory-api` scope (optional scope of `chat-api`) and
sends it in `X-Forwarded-Access-Token` on each run; the assistant's `mcp` toolset relays it as `Authorization`, which
Docker Agent supports under `serve ag-ui`. `dev-test-agent` does the same as the chat, and calls `/mcp` with
Paul's token.

## Commands

| Command | Effect |
|---|---|
| `npm run stack:up` | stack with the real LLM (`ANTHROPIC_API_KEY` in `.env`, not versioned) |
| `npm run stack:up:dev-llm-proxy` | stack with the LLM mock, no key needed |
| `npm run images:build [-- [--push] <repository> <tag>...]` | build the product's images `factory-api`, `factory-ui` and `factory-builder-agent` as `<repository>/<name>:<tag>` (`ghcr.io/la-fabrique/agent-factory/<name>:local` by default); `--push` pushes them (see [Releasing](#releasing)) |
| `npm run stack:verify [-- <epic>]` | `check`, then API scenarios against the LLM mock |
| `npm run stack:verify:real-llm [-- <epic>]` | API scenarios with the real key, run by hand; scenarios with forced answers are skipped; report in `packages/dev-test-agent/reports/real-llm/` |
| `npm run landing:serve` | preview the public website on http://localhost:8090 |
| `npm run factory-ui:e2e` | `@e2e` scenarios of the factory UI in a browser (`scripts/web-app-e2e.sh`), fresh stack with the LLM mock; an epic's features must be listed in `features` of the web app's `playwright.config.ts` (and in `paths` of `packages/dev-test-agent/cucumber.mjs` for `stack:verify`); each run replaces the browser evidence `playwright-report/epics.ndjson`, so `--grep` leaves the other scenarios without evidence |
| `npm run ci:check` | dependencies, `npm run check` and `npm run factory-api:db-test`, without the stack (CI `check` job) |
| `npm run factory-api:db-test` | tests of factory-api's storage on an empty PostgreSQL |
| `npm run ci:stack` | every scenario on one fresh stack: full run, `@slow`, browser proofs (CI `scenarios` job); a failed run leaves the containers' logs in `packages/dev-test-agent/reports/stack.log` |
| `npm run spec:status` | progress of the epics (`design/status.md`) |
| `npm run docs:review` | review one unit of the documentation with the agent `.github/agents/docs-reviewer.yaml` and print the issues it would file, without filing any (`ANTHROPIC_API_KEY` in `.env`); the `docs-review` workflow, started by hand (`gh workflow run docs-review`), files them, one unit per run, with the repository secret `ANTHROPIC_API_KEY`; its `dry-run` input only reports them |

## Releasing

Pushing a `vX.Y.Z` tag runs the `release` workflow: it builds the three product images with `scripts/images-build.sh`,
pushes them to GHCR as `ghcr.io/la-fabrique/agent-factory/<name>:X.Y.Z` and `:X.Y` (only `:X.Y.Z` for a pre-release
such as `v0.4.0-rc.1`), then creates the GitHub release with the `docker pull` commands. The images are
`factory-api`, `factory-ui` and `factory-builder-agent`. Agent Deployer, with the image of the published agents, and
Agent Registry are released from their own repositories, and run here from their pinned images.

```sh
git tag v0.4.0 && git push origin v0.4.0
```

## Traces

With `OTEL_EXPORTER_OTLP_ENDPOINT` set in `.env` (for example `http://otel-collector:4318`, OTLP over HTTP), the
assistant and the published agents send their OpenTelemetry traces and metrics; without it, nothing is sent. This address must be
reachable from the agents network. An agent already running gets it at its next start by the deployer.

| Variable | Given to | Role |
|---|---|---|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | assistant, published agents | the collector's address, `http://` or `https://` |
| `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` | assistant, published agents | `true` puts the messages and the tools' content in the traces |
| `OTEL_EXPORTER_OTLP_HEADERS` | assistant | the collector's credential, for example `Authorization=Basic%20<key>` |
| `OTEL_RESOURCE_ATTRIBUTES` | assistant | more attributes on its traces |

- **Which agent ran**: the resource attribute `agent_factory.agent.name` (`support-rh`, or `factory-builder-agent` for the
  assistant). Only an agent another one delegates to has an `invoke_agent` span, which carries its key in the YAML.
- **A collector that requires a credential**: published agents do not get the headers, since an agent with a shell could
  read them, so it refuses their traces. Point the endpoint at your own collector, which adds the credential.
- **Errors**: the text of tool and LLM errors is always in the traces, even without the capture. It may quote what a
  person said (`no employee named Jane Doe`): filter it in the collector if needed.
- **Outgoing calls**: with traces on, the agents' HTTP calls (LLM, MCP tools, sites read with `fetch`) may carry the
  `traceparent` and `baggage` headers, the latter with the conversation id.
- **Company tools**: once the endpoint is set, a deployment fails when a tool's access (`company-tools/<tool>`) names an
  `OTEL_EXPORTER_OTLP_*` variable or the capture.

`TELEMETRY_ENABLED=false` in the images is another matter: Docker's own usage telemetry.

## Agent states

| State | When |
|---|---|
| In progress | the assistant has started the agent (tool `start_agent`): its workspace exists in the factory's database, without a definition |
| Draft | the assistant has submitted a valid definition (`<name>.yaml` in its workspace; submitting starts the agent when needed) |
| Ready | Paul declared it ready, to the assistant (tool `declare_agent_ready`) or in the factory; the factory keeps the fingerprint of the declared draft: a new draft puts it back to draft |
| Published | the agent registry offers a Ready deployment of it, whether the factory published it or not |

A published agent stays Published while Paul changes it: `GET /api/agents` gives its `newVersion`, `draft` or
`ready`, when its last definition differs from the one it was published with (its digest is kept).
The factory shows it as a "New version" mark next to the state, and brings back "Declare ready" for a draft one.

The factory relays through nginx `GET /api/agents[?state=<state>]`, `GET /api/to-do`, `POST /api/agents/<name>/ready`, `DELETE /api/agents/<name>`, `GET /api/company-tools[/<name>]`, `GET /api/agents/<name>/tools`,
`GET /api/tool-requests`, `GET|PATCH /api/tool-requests/<name>`, `GET|POST /api/agents/<name>/backup`, `POST /api/agent-loadings`, `GET /api/backup-repositories`, `PUT|DELETE /api/backup-repositories/<name>`, `GET /api/settings` and, for reading only, `GET /api/agents/<name>/files[/<path>]`. `CHAT_URL` (factory-api, `http://localhost:5175` by default) is the chat address: when empty,
the factory does not offer to open the chat (test service `factory-api-without-chat`).

### Links to other apps

The bottom of the factory's menu shows links to the company's other apps, after the chat and the evaluator. Mount a
JSON file in the factory-api container and point `APP_LINKS_FILE` to it; unset, no link. The format is the chat's
([agent-chat, "Links to other apps"](https://github.com/la-fabrique/agent-chat/blob/main/docs/deployment.md)): one file
can serve both.

```json
[
    {
        "label": { "key": "appLinks.agentMonitoring", "fallback": "Agent monitoring" },
        "url": "https://monitoring.example.com/",
        "icon": "activity",
        "newTab": true,
        "groups": ["it"]
    }
]
```

| Field | Default | |
|---|---|---|
| `label.key` | required | key of the company's texts (`company-locales/<language>.json`, below), shown in the person's language |
| `label.fallback` | the key | shown when no text has this key |
| `url` | required | `http` or `https` address |
| `icon` | `link` | [Lucide](https://lucide.dev/icons/) icon name |
| `newTab` | `false` | `true` opens the app in a new tab |
| `groups` | everyone | groups of the person's token (`groups` claim); a member of one of them sees the link. Never empty |

factory-api reads the file at start (restart it after a change; a faulty link, an unknown field included, stops the
start, naming it) and gives each person their links in `GET /api/settings`. A person who only has the tool requests sees
them too; a person with the "reserved" page gets none. The scenarios' list is `factory-app-links` in `compose.test.yml`.

The company's texts go in `/usr/share/nginx/html/company-locales/<language>.json` of the factory-ui container (mount
that directory). They name the links and replace any text of the factory with the same key:

```json
{ "appLinks": { "agentMonitoring": "Supervision des agents" }, "shell": { "otherApps": "Nos applications" } }
```

A text missing in the person's language falls back on the factory's, then on `label.fallback`, then on the key; never
on the company's text in another language. The format is the chat's: one directory can serve both. The scenarios' texts
are in `packages/dev-test-agent/company-locales`.

## Company tools

A person of the IT (realm role `resource-admin`) prepares each company tool outside the factory, as a `CompanyTool` of the agent registry (a kind Agent Registry adds to agentregistry): `spec.title`, `spec.description`,
`spec.toolset` (one Docker Agent toolset, each value it needs written `${env.NAME}`) and the annotation
`la-fabrique.github.io/groups` (the teams that may build with it). It enters the values in OpenBao, in the kv v2 mount
`company-tools`, at `company-tools/<tool>`, one key per variable. `scripts/agent-runtime.sh apply` prepares
`rh-documents` and `calendrier-equipe` for `human-resources`; a validated MCP server is a company tool whose toolset is
of type `mcp`.

| Who | Reads |
|---|---|
| Paul, in the factory (`GET /api/company-tools`) | the tools of the teams of his token (`groups` claim of the `factory-ui` client): title and description, never the toolset |
| the assistant (`list_validated_mcp_servers`) | the tools of the creator's teams with their toolset to copy, from the token it relays (`groups` claim of the `factory-api` scope) |
| factory-api, in OpenBao (token `dev-factory-api-vault-token`, `company-tools/subkeys/*`) | the names of the values entered, never a value |
| the agent deployer, in OpenBao (token `dev-agent-deployer-vault-token`, `company-tools/data/*`) | the values of the tools a published agent uses, at each start |

A definition's toolset that carries access (type `mcp`, `api`, `openapi`, `a2a`, or an address, a command, headers,
an environment) must copy a company tool exactly, except `tools` and `instruction`; otherwise it is refused, as a key
of its own when a header or environment value names no variable. A command of a `script` toolset may pass a variable
on under its own name (`NAME: ${env.NAME}`): it inherits the agent's environment anyway. Publishing checks again that each tool is still
prepared and that each of its variables has a value in OpenBao. Which agents use a tool is read from the last accepted
definitions. The scenarios stand in for the IT as `jean`: his Keycloak token signs in to OpenBao (writes and deletes,
never reads).

The IT withdraws a tool by deleting its `CompanyTool`. On each publication, factory-api records the agent's company
tools and the digest of the published definition in its database. Every
`PUBLISHED_TOOLS_CHECK_INTERVAL_MS` (60 s by default, 2 s in the dev and test stacks), it compares them with the
`CompanyTool` names the registry still holds, whatever their state. An agent that lost one is withdrawn through the
deployer, loses its ready mark (it is a draft again) and keeps the reason, shown in `GET /api/agents` (`deactivation`)
until it is published again. An agent the deployer cannot withdraw is logged and tried again at the next round,
without holding back the others; a failed round (registry unreachable) is tried again as a whole. Publication, deletion
and deactivation of one agent run one after the other, even with several factory-api. At its first round, factory-api records the company tools of
each agent it published before it kept them, read from the agent's last accepted definition. An agent it published but
has no definition of (published before the factory kept the agents in PostgreSQL) is named in its log: it stays
published even when the IT withdraws one of its tools. Delete such agents, or create and publish them again.

## Backup repositories

An agent creator backs an agent up from its page: the factory copies the files of its workspace to the branch
`backup/<agent>` of a git repository and opens a pull request. The repositories must be on GitHub (github.com or GitHub
Enterprise Server). To add one, a platform administrator (realm role `platform-admin`, `alice` in development):

1. enters an access token of the git host in OpenBao, in the kv v2 mount `backup-repositories`, at
   `backup-repositories/<name>`, under the key `token`, and the `https` address of the repository under the key
   `address`; the token must be able to write the contents and the pull requests of the repository;
2. configures the repository, with the same name and its `https` address, on the "Backup repositories" page of the
   factory.

factory-api reads the token at each backup and never gives it to anyone. It sends it only to the address entered with
it: after changing the address of a repository, enter its access again, with the new address. Every agent creator sees every configured
repository; without one, the factory offers neither the backup nor the loading. Withdrawing a repository deletes nothing on the git
host nor in OpenBao.

An agent creator loads an agent from the same repositories, with "Create a new agent", then "Load an agent"
(`POST /api/agent-loadings` `{repository, folder, branch?}`): the token must be able to read the contents of the repository. factory-api reads the
folder on the branch, the default one when none is given, through the API of the git host, and copies its text files as
they are. The last folder of the path names the agent, and `<name>.yaml` must be among the files. The paths are
checked as `write_workspace_file` checks them, the definition as `submit_agent_definition` checks it, and the text
files hold 1 MB at most in all. The agent is kept as a draft with all its files, or not at all: a name already taken
is refused, never replaced. What is not UTF-8 text, the links and the submodules are left out, and the answer names
them (`leftOut`). The factory does not keep where the agent comes from.

| Variable of factory-api | Default | |
|---|---|---|
| `OPENBAO_BACKUP_REPOSITORIES_MOUNT` | `backup-repositories` | mount of the tokens |
| `GIT_HOST_TIMEOUT_MS` | `30000` | how long it waits for each answer of the git host |

## Requested tools

When no company tool provides what an agent needs, the assistant requests the tool with the MCP tool
`request_tool {name, title?, description, agent}`. The request is a `CompanyTool` of the agent registry without a
toolset, labelled `la-fabrique.github.io/tool-state` (`requested`, `being-built`, `refused`) and annotated
`la-fabrique.github.io/needed-by` (the agents waiting for it, comma-separated). The catalog of company tools leaves
out every labelled tool. Before offering a request, the assistant reads the tools already requested with
`list_requested_tools` (name, description, state, agents waiting): when one serves the need, it offers
to wait for it too and, once Paul agrees, adds the agent to it with `request_tool` under that name instead of
requesting it twice, and the tool's reply names the agents already waiting. Under the name of a company tool,
`request_tool` is refused: "already validated" when the tool is prepared for one of the creator's teams (read from the
token), otherwise "name taken", saying nothing of the tool.

| Change | Who | Effect |
|---|---|---|
| request | the assistant | the agent waits for the tool; its ready mark is erased and it cannot be declared ready until the tool is validated |
| `requested` → `being-built` → `refused` → `requested` | an agent creator, in the factory (`PATCH /api/tool-requests/<name>`) | a refused tool blocks the agents waiting for it |
| validation | the IT, by applying the `CompanyTool` with its toolset and its teams, without the label | the agents stop waiting; Paul declares them ready again |

The scenarios remove every labelled tool, every tool annotated `la-fabrique.github.io/applied-by-scenario` (what the
IT prepares in a scenario) and the values they entered in OpenBao, before each scenario; the e2e reset does the same in
the registry.

## Deleting an agent

Paul deletes an agent in the factory (`DELETE /api/agents/<name>`), whatever its state. factory-api reads everything
first, so a registry that does not respond refuses the deletion (503) and leaves the agent as it was; then:

1. the agent deployer withdraws the agent (`DELETE /agents/<name>`), published or not, with its secrets and its
   declaration in the registry; a deployer that does not respond refuses the deletion (503) and leaves the agent as
   it was (test service `factory-api-without-deployer`);
2. the agent is removed from the agents waiting for each requested tool; the request itself stays;
3. the workspace, its uid and its ready mark are removed, and `.deleted/<name>` remembers the deletion.

An agent the factory did not publish (`factory-builder-agent`) is refused (409). Deleting again finishes a deletion cut
short. While `.deleted/<name>` exists, `write_workspace_file` and `submit_agent_definition` tell the assistant the
agent was deleted rather than restarting it; `start_agent` under that name clears the mark.

### Agent uid

The factory names an agent by its name, but a name comes back once its agent is deleted. Each agent with a
workspace therefore has a `uid` (random UUID), given by `start_agent`, or with its first definition for an
agent saved without a start. Deleting the agent removes it; a new agent under the
same name gets another one. `start_agent` and `GET /api/agents` return it: a brick that keeps data about an agent
outside the factory (the evaluator first) keeps it under the `uid`, not the name. An agent published on the
platform that the factory never prepared has none.

## Agent workspace

Each agent has one workspace in the factory's database (see [Factory database](#factory-database)): the files the assistant writes for it
(need, scripts…) and its definition. The assistant acts on it through four MCP tools of factory-api:

- `start_agent {name}`: creates the workspace under a readable name (`Congés RH` becomes `conges-rh`); a name already
  taken is refused with a free one offered (`conges-rh-2`).
- `change_agent {name}`: reads an agent the factory keeps, under its own name, to change it or to reuse its
  need: gives its `need.md`, its definition and its skills, and starts nothing. An unknown agent is refused, a
  deleted one too, with the reason.
- `write_workspace_file {agent, path, content}`: writes or replaces a file, folders included. A path that leaves the
  workspace is refused, one too long for a file system too (255 bytes per name, 1024 in all), and so is `<name>.yaml`: the definition only goes through `submit_agent_definition`, which
  checks it.
Paul reads the workspace in the factory, at `/agents/<name>?file=<path>`, and never changes it there: factory-api
answers 405 to any method other than GET on `/api/agents/<name>/files`. Without `file`, the page opens the need. It
shows the need apart from the files copied on publication, and Markdown files as formatted text, with a button to
read their source. `FACTORY_UI_URL` (factory-api,
`http://localhost:8081` by default) is the factory's address: the assistant gets the link of each file it writes, to
give it to Paul; when empty, it gets no link. A published agent never reads its live workspace: on each publication,
factory-api copies the workspace as a version named after the SHA-256 of all its files, and the deployer runs the
agent on that version, read-only. `need.md` is left out of the copy: the agent does not run it, and
changing its groups alone does not restart the agent. The copy is refused when its definition is no longer the one
declared ready. A new draft never reaches the agent; the versions stay until the agent is deleted.

## Factory database

factory-api keeps everything it knows of the agents in its own PostgreSQL database (`DATABASE_URL`), schema `factory`:
workspaces, published versions, ready marks, evaluations, publications. It creates its tables at start, in an empty
database, and alone writes in it. Several factory-api may share the database: it holds the locks that keep two actions
on one agent apart. These locks last as long as a session: a connection pooler in transaction mode does not suit. An
action whose lock is lost with its connection starts over under a new one. At start, factory-api waits up to 60 s for the
database, then stops.

The agent deployer and the evaluator create the files of the agents they run themselves, from two views of the schema
`agent_files_v1`. The contract is `design/architecture/contracts/agent-files.v1.sql`: a change is made here first, then
carried over to their repositories. The factory keeps no file mode: the views tell that a file is `executable` when its
content starts with `#!`, the deployer and the evaluator create it with the right to run it, and a backup writes it as
executable in the repository.

| Reader | View | Role, given to factory-api | In development |
|---|---|---|---|
| agent deployer | `published_version_files` | `AGENT_DEPLOYER_DATABASE_ROLE` | `factory_agent_deployer` |
| evaluator | `draft_files` | `EVALUATOR_DATABASE_ROLE`, required with `EVALUATION_REQUIRED=true` | `factory_evaluator` |

Whoever installs the platform creates the database and the login roles, and lets them connect; factory-api grants each
one its view at start, and takes the views back from every other role: a detached evaluator reads nothing once
factory-api has restarted. All the factory-api of one database therefore take the same roles and `EVALUATION_REQUIRED`. In development, `compose.dev.yml` creates them, and the database is in memory: `stack:down`
loses the agents.

`npm run factory-api:db-test` runs the tests of this storage (interrupted deletion, two factories at once, contract) on
a PostgreSQL started for them; `stack:verify` and `ci:check` run it too. `npm run check` skips them.

## Evaluating an agent

Evaluation is optional: the factory works without an evaluator, and an agent is then declared ready and published
without an evaluation. `EVALUATION_REQUIRED=true` on factory-api attaches an evaluator: only then does factory-api open
its two evaluation routes (`to-evaluate` and `evaluation`), show the result, and refuse `declare_agent_ready` on a
failing example. Otherwise (`false` or empty; `false` in the development stack; any other value stops factory-api at start) those routes answer `404` without `unknown`, and no result kept from before counts.
The factory never calls the evaluator: the evaluator reads the agent from the factory and gives it the result. The
scenarios (`compose.test.yml`) attach one and play it themselves, through those routes.

Each web app leads to the other through its menu, from the address its container gets at start: `EVALUATOR_UI_URL`
for factory-ui, `FACTORY_UI_URL` for evaluator-ui, written into `/config.json` (an nginx template, the file system
staying read-only; the Vite server serves the same file in development). Empty, the link is left out: a factory
without an evaluator shows none. factory-api never gets the evaluator's address.

`GET /api/settings` of factory-api says `evaluation: true` only when an evaluator is attached. Otherwise factory-ui
shows nothing of the evaluation: no tab, its page leads back to the workspace, the home page asks no check on
examples, and factory-api answers `404` on `/api/agents/<name>/evaluation`. With one, the page of the last result
leads to the evaluator's screens.

factory-api, for evaluators, with the person's token (audience `factory-api`, role `agent-editor`), as written in
`design/architecture/contracts/factory-for-evaluators.openapi.yaml`:

- `GET /api/agents/<name>/files[/<path>]` and `GET /api/agents/<name>/tools`: the files of the agent's workspace, and
  the name, title and description of its company tools, never their access. The factory UI reads them too, so they
  answer with or without an evaluator, and for an agent without a definition. Each answer carries the agent's `uid`,
  absent only when the database cannot give it; `404` with `unknown: true` when
  the factory does not know the agent, without it when only the file is missing; `503` when the files or the
  tools cannot be read.
- `GET /api/agents/<name>/to-evaluate`: the agent's uid, the digest of its last accepted definition, its LLM models and
  the names of its company tools, once checked as a publication does (still prepared, still for the creator's teams,
  access entered); `409` with the uid and the reason when it may not be evaluated, `404` when the factory does not know
  it.
- `PUT /api/agents/<name>/evaluation`: the result `{uid, definitionDigest, outOfDate, examples: [{question, expected,
  passed, reason}]}`, kept with the agent; `404` when the uid is no
  longer the agent's.

Paul reads the last result at `/agents/<name>/evaluation` (`GET /api/agents/<name>/evaluation`); the agent list shows
`1 of 2 examples pass` next to an evaluated agent's state. A new definition, or a changed example the evaluator
reports, makes the result out of date. A last result with a failing example, even out of date, refuses
`declare_agent_ready`; an agent never evaluated can be declared ready. Deleting an agent deletes its result in the
factory.

## Building an agent step by step

The assistant builds an agent in steps and waits for Paul's agreement before each next one: the name (`start_agent`
only once Paul agrees to it), the need, the skills when Paul explains a procedure, then the tools and the definition. The method of each step is a Docker Agent
skill in `packages/factory-builder-agent/skills/<step>/SKILL.md`, which the image installs in
`/home/docker-agent/.agents/skills/` (`skills: true` in `factory-builder-agent.yaml`). The first one, `need`, writes
`need.md` (who uses the agent, what it answers, what it must not do, its sources) with `write_workspace_file`, gives
Paul the link and asks him to check it. Two lines of the need are reused later, in any conversation: `Groups: everyone`
(or the names of the groups) at publication, and `Requested tool: <name>: <what it must do>` once that tool is ready. A
need without the `Groups:` line makes the assistant ask who the agent is published for.

The second, `agent-skill`, makes a skill of a procedure Paul explains, once he agrees to it. A skill is one file of the
agent's workspace, `.agents/skills/<skill>/SKILL.md`, the folder Docker Agent loads
([Skills](https://docs.docker.com/ai/docker-agent/features/skills/)); the definition turns the skills on with
`skills: true`. Paul reads the skill in the factory, and the definition comes only once he agrees with it. The skills are
published with the definition; a skill changed later leaves the agent ready and reaches the published agent only at the
next publication.

With the LLM mock, `build-support-rh` (the default script) plays this conversation turn by turn: name proposed, agent
started, need written, tools offered, definition submitted. A message that changes the course selects its own
script before Paul sends it (`rename-conges-rh`, `add-rtt-to-the-need`, `propose-tools`, `refuse-google-drive`). When Paul asks for payroll data,
`offer-donnees-paie` offers to request the tool `donnees-paie` and records it once he agrees, `decline-donnees-paie`
requests nothing, and `join-donnees-paie`, chosen when the factory already lists `donnees-paie`, offers to wait
for it too and adds the agent to that request once he agrees.

When Paul asks to change "support-rh", `change-support-rh` takes it up (`change_agent`), writes its need again and,
on his next message, adds RTT to it; `change-conges-rh` relays the refusal for an agent the factory does not know.
`revise-support-rh` submits the new definition, which only cites the article in addition.

When Paul explains how to handle a maternity leave, `offer-maternity-leave` offers the skill `maternity-leave`, writes it
once he agrees, then submits a definition that uses it; `decline-maternity-leave` writes nothing.
`add-seniority-to-maternity-leave` reads the skill with `change_agent` and writes it again with one more step: the mock
builds the new file from what the factory gave, so a skill that comes back incomplete fails the scenario.

The leave agent `conges` uses the tools of a payroll software that does not exist: `recap-conges` answers
Paul's description, and `finish-conges-with-leave-balances`, `finish-conges-with-payroll-data`,
`finish-conges-without-a-tool` and `finish-conges-with-its-own-key` submit its definition through each tool, through
none, or with a key written in it; `publish-conges` publishes it.

The assistant offers only the tools `list_validated_mcp_servers` gives for the creator's team, by title and what each
one does, and uses one only once the creator agrees; it never asks for a key or an address, and when the team has no
tool for the need, it says only that, never which team has one. With the LLM mock, the conversation of the leave
agent quotes that list at the offer turn: `offer-leave-balances` offers "Leave balances" and submits a definition with
it once Paul agrees, `decline-leave-balances` submits one without it, `offer-a-request-for-leave-balances` (Julie, of
`sales`) and `offer-a-request-for-payroll-data` (Paul, for the payroll data) offer to request a tool.

## Publishing an agent

Paul asks the assistant to publish the agent he declared ready. The `publish_agent` MCP tool of factory-api checks
the agent, then asks the agent deployer (`AGENT_DEPLOYER_URL`) to run it: `PUT /agents/<name>` with names and
references only (workspace reference and digest, LLM provider and models, company tools, groups), never a secret, a path or a runtime detail. It then reads `GET /agents/<name>` until the agent
is `ready` at the requested `revision`, or `failed` with its reason: the agent is then offered in the chat. The request
also names, for every agent, the programs its scripts and skills may count on (`needs.programs`: `bash`, `curl`, `gh`,
`git`, `jq`, `node`, `npm`, `python3`): a deployer that lacks one refuses the agent, and the publication fails with its reason.

- Paul chooses who uses the agent among the groups of `AGENT_GROUPS` (comma-separated; the `list_agent_groups`
  tool gives them): `publish_agent {name, groups?}` sends them to the deployer, which writes them in the
  `la-fabrique.github.io/groups` annotation, and leaves it out for everyone. Another group is refused; republishing
  replaces the groups.

- What the deployer does with the request (container, secrets, access of the company tools, declaration in the
  registry, revisions, restarts) is documented in its repository: [Agent Deployer](https://github.com/la-fabrique/agent-deployer/blob/main/docs/development.md).
  The revision factory-api sends is a hash of what the agent runs (workspace digest, LLM, company tools), not of its
  groups: publishing again unchanged keeps the running agent and only renews its declaration.
- factory-api has the deployer withdraw an agent still not ready after `PUBLISHED_AGENT_READY_TIMEOUT_MS` (420000 by
  default), which stops its start and removes the previous version too. Keep it above the deployer's own limit,
  `AGENT_START_TIMEOUT_SECONDS` (60 by default) plus 5 minutes. An agent that does not start is not
  published, and Paul reads the deployer's reason (scenario `agents-do-not-start` of `dev-agent-deployer`).
- A name the factory did not publish (an Agent without the annotation) is refused, by factory-api and by the deployer.
- A registry or a deployer that does not respond refuses the publication. The scenarios call the `publish_agent` tool
  of the test services `factory-api-without-registry` and `factory-api-without-deployer` directly: the assistant only
  reaches `factory-api`.
- `scripts/remove-published-agents.sh` removes the agents' containers (`stack:down`, and before the scenarios, those a
  `stack:up` left): Compose does not know them.
- The scenarios, locally as on CI, stop at the deployer's contract: `dev-agent-deployer` takes the place of the real
  deployer. They check what the factory asks for and the version it stored, never a running agent. To try a published
  agent, start the complete stack with `stack:up` or `stack:up:dev-llm-proxy`.
- The published agents run from the `produced-agent` image released with Agent Deployer, under the same version; the
  deployer pulls it when missing. Its Docker Agent must be compatible with the version pinned in the
  Dockerfiles of `factory-api`, which checks the definitions, and `factory-builder-agent`: compare them when either
  changes, and keep `scripts/docs-review.sh` on the same version.
- A new release of the deployer restarts no agent. To move an agent to its image, for example after a security fix,
  publish it again, even unchanged: it does not answer while the new container starts, and the previous one comes back
  when the new one does not start.

Three Compose files, loaded on top of each other, so that nothing simulated or test-only ships with the product:

| File | Contents | Loaded by |
| --- | --- | --- |
| `compose.yml` | The product's services only; the company's systems are reached at addresses from the environment | everything |
| `compose.dev.yml` | Stand-ins for the company's systems (`dev-*`, Keycloak, PostgreSQL), their wiring, ports on localhost | `stack:up`, tests |
| `compose.test.yml` | Scenario runners (`test-agent`, `factory-ui-e2e`), the mock that replaces the agent deployer, `factory-api-without-chat`, `factory-api-without-registry`, `factory-api-without-deployer` and `factory-api-without-evaluator` | `stack:verify`, `<web app>:e2e` |

The agents the agent deployer runs live beside the platform, in its own Compose project `<project>-runtime`
(`compose.runtime.yml`, driven by `scripts/agent-runtime.sh`). Start order: runtime (`up`, creates the networks), then
platform, then `apply` (declares the External runtime, the company tools and the assistant to the registry, http://localhost:12122); stop order is the reverse. Two
networks: `agents` (the agents, the assistant, and `dev-llm-proxy` they call; the chat joins it) and `control` (the agent deployer and the Docker proxy only:
an agent never reaches the proxy). `stack:up` and `stack:down` follow this order; `stack:verify` and `factory-ui:e2e`
start no runtime, only the `agents` network (`scripts/agent-runtime.sh network`).

A second stack starts beside a running one when its host ports are moved, in the shell or in `.env`: `KEYCLOAK_PORT`,
`FACTORY_UI_PORT`, `DEV_LLM_PROXY_PORT`, `AGENT_REGISTRY_PORT`, `OPENBAO_PORT`. They move the host port only: the scenarios, which run
inside the stack's network, and `scripts/agent-runtime.sh` follow them. Signing in from a browser works on the default
ports alone, as Keycloak issues its tokens for `keycloak.chat.local:8180` and accepts the factory on `localhost:8081`.

By default, the assistant talks to the LLM mock; `compose.real-llm.yml`, on top of `compose.dev.yml`, connects it to
Anthropic's API.
