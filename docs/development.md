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
| `factory-api` | API for conversations and for reading the factory (agents and their state, company tools of the creator's teams and of each agent, link to the chat), MCP tools (validated catalog, definition submission, "ready" declaration, tool request, publication), tool requests, Docker Agent dry-run; gives an evaluator the agent to evaluate and keeps the last result it gives |
| `builder-assistant` | assistant agent (Docker Agent YAML, served with `serve ag-ui`), declared to the agent registry on its External runtime (`agent-registry.yaml`); its token is in OpenBao at `agent-tokens/builder-assistant`, and its opening message makes it speak first in each new chat conversation |
| `produced-agent` | image of a published agent (`docker agent serve ag-ui`), started by the agent deployer, one container per agent; not built by Compose (`npm run produced-agent:build`) |
| `factory-ui` | factory console (English and French): home page with a link to the assistant in the chat, Agents page (state, waiting and blocked marks, "Declare ready", "Delete", link to the chat) tools page (the company tools of Paul's teams, each with the agents that use it, and the requested tools: description, state), Tools section on an agent's page; `@e2e` scenarios in `e2e/` (playwright-bdd) |
| `dev-llm-proxy` | mock of Anthropic's Messages API, driven by scenario (tests and development only) |
| `landing` | public website (static HTML, published on GitHub Pages: https://la-fabrique.github.io/agent-factory/) |
| `dev-registry-llm-key` | simulated LLM key registry (`llm.apiKey`), contract `design/architecture/contracts/llm-key-registry.openapi.yaml`, development only |
| `agent-registry` | the company's agent registry: agentregistry (Go), a catalog with an External runtime only: it runs no agent, it gives the chat the address each agent answers at |
| `agent-deployer` | the Docker agent deployer (Go): serves the deployer contract (`design/architecture/contracts/agent-deployer.openapi.yaml`), runs each published agent in a container, draws its token and its LLM key, gives it the access of its company tools, and declares it in the agent registry |
| `evaluator-api` | the evaluator's API (TypeScript), optional: keeps Paul's examples and the reports of their evaluations by agent uid, serves the assistant's evaluation MCP tools, reads the agent to evaluate from factory-api, has it evaluated by evaluator-runner and gives factory-api the result |
| `evaluator-ui` | the evaluator's screens (English and French): the agents of the factory with their last result, the evaluations of an agent, the examples of one evaluation, and one example across the evaluations; read-only, through evaluator-api (`/api/agents…`, `GET` only); `@e2e` scenarios in `e2e/` (playwright-bdd) |
| `evaluator-runner` | the Docker Agent evaluator (TypeScript): serves the evaluator contract (`design/architecture/contracts/agent-evaluator.openapi.yaml`), evaluates an agent that is not published on the creator's examples with Docker Agent's eval, one hardened container per example, with the access of its company tools; never declares it in the agent registry |
| `dev-payroll-mcp` | simulated payroll software (MCP, Streamable HTTP), reached by the scenarios' company tools at `http://payroll.dev.internal/mcp`; tells which `Authorization` each tool call carried (`GET /calls`); scenarios only (`compose.test.yml`) |
| `dev-test-agent` | API scenarios of the epics (Cucumber); stands in for the chat (agents from the registry, tokens from OpenBao, AG-UI); before each scenario, has the deployer withdraw the published agents and empties the definitions volume |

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
the agent creators. A person of the IT (`resource-admin`) gets the tool requests alone.

| Person | Group | Role | Sees in the chat |
|---|---|---|---|
| `paul` | `human-resources` | `agent-editor` | the assistant, the agents for everyone or `human-resources` |
| `julie` | `sales` | `agent-editor` | the assistant, the agents for everyone; no company tool |
| `marie`, `jeanne` | `human-resources` | none | the agents for `human-resources` or everyone |
| `jean` | `it` | `resource-admin` | the agents for `it` or everyone |
| `alice` | `it` | `platform-admin` | the assistant, the agents for `it` or everyone |

### Roles of the platform

A realm role says what its holder may do on the platform; a group only names a team of the company, hence on which
objects the role applies. A person's role is named `<entity>-<level>`: the entity is an agent, a resource (a company
tool, with its access) or the platform; the level is `viewer`, `editor` or `admin`, each holding the one below.

| Role | Held by | Right | Status |
|---|---|---|---|
| `agent-publisher` | services | change the agent registry, call the deployer and the evaluator | in place |
| `agent-editor` | agent creators | use the assistant and the factory: create, evaluate, publish and delete agents | in place |
| `resource-admin` | people of the IT | prepare the company tools: declare and withdraw them, choose their teams, enter their access | in place |
| `platform-admin` | people who maintain the platform | change the assistant, see and withdraw any agent; holds the two roles above | in the realm, as a composite of the two roles above; nothing gives it a right of its own yet |
| `agent-viewer`, `agent-admin`, `resource-viewer`, `resource-editor` | nobody | none: names kept for a later need | kept for later |

Any change to these roles is reported here. Who reads them:

| Where | Rule |
|---|---|
| agent registry | an agent annotated `la-fabrique.github.io/roles` is listed only to the holders of one of these roles, on top of the rule of its groups: the assistant carries `agent-editor` and no group; a `resource-admin` applies and deletes the `CompanyTool` resources, and nothing else |
| factory-api | `/api` and `/mcp` answer 403 to a token without `agent-editor`; the tool requests (`/api/tool-requests`) also answer a token with `resource-admin` |
| factory-ui | reads the roles of the same token: the whole factory with `agent-editor`, the tool requests alone with `resource-admin`, a "reserved" page otherwise |
| OpenBao | a Keycloak token issued for the vault that carries `resource-admin` signs in (`auth/jwt`, role `resource-admin`) and writes or removes the access of the company tools, without reading it |

A person of the IT has no web app yet: in development, the public client `company-tools-cli` gives them a token
against their password, for the agent registry (scope `agent-registry`) or the vault (scope `openbao`).

The agent registry requires a Keycloak token on every call (audience `agent-registry`). The chat exchanges the
person's token for it; factory-api gets one by client credentials with its client `factory-api`, the agent deployer
with its client `agent-deployer`, and `scripts/agent-runtime.sh` with `agent-publisher` to declare the assistant: all
hold the realm role `agent-publisher`, which applies, deletes and sees every agent. The script prepares the company
tools as `jean`, with his `resource-admin` role. The agent deployer requires a token with that role for
the audience `agent-deployer` (optional scope of `factory-api` and `agent-publisher`). The evaluator runner requires a
token with that role and no person behind it, for the audience `evaluator-runner` (optional scope of `evaluator-api`
only, whose client holds that role for it alone). `dev-test-agent` reads the
registry as a person (`paul` by default) or as `agent-publisher`, prepares the company tools as `jean`, and calls the
deployer as `agent-publisher`.

factory-api requires the person's token on `/api` and on the assistant's tools (`/mcp`), audience `factory-api`, with
the realm role `agent-editor`. The
factory UI gets it through its client `factory-ui`. The assistant declares `la-fabrique.github.io/person-audience:
factory-api`: the chat exchanges the person's token for the `factory-api` scope (optional scope of `chat-api`) and
sends it in `X-Forwarded-Access-Token` on each run; the assistant's `mcp` toolset relays it as `Authorization`, which
the Docker Agent fork supports under `serve ag-ui`. `dev-test-agent` does the same as the chat, and calls `/mcp` with
Paul's token.

## Commands

| Command | Effect |
|---|---|
| `npm run stack:up` | stack with the real LLM (`ANTHROPIC_API_KEY` in `.env`, not versioned) |
| `npm run stack:up:dev-llm-proxy` | stack with the LLM mock, no key needed |
| `npm run docker-agent:build` | build `ai-build-docker-agent:dev` from the commit of la-fabrique's Docker Agent fork pinned in `scripts/docker-agent-build.sh`, once per commit; the assistant, the published agents and factory-api take their binary from it |
| `npm run produced-agent:build` | build Docker Agent if needed, then the published agents' image `ai-build-produced-agent:dev`; run by `stack:up`, `stack:verify` and `<web app>:e2e` before Compose |
| `npm run stack:verify [-- <epic>]` | `check`, then API scenarios against the LLM mock |
| `npm run stack:verify:real-llm [-- <epic>]` | API scenarios with the real key, run by hand; scenarios with forced answers are skipped; report in `packages/dev-test-agent/reports/real-llm/` |
| `npm run landing:serve` | preview the public website on http://localhost:8090 |
| `npm run factory-ui:e2e`, `npm run evaluator-ui:e2e` | `@e2e` scenarios of that web app in a browser (`scripts/web-app-e2e.sh`), fresh stack with the LLM mock; an epic's features must be listed in `features` of the web app's `playwright.config.ts` (and in `paths` of `packages/dev-test-agent/cucumber.mjs` for `stack:verify`); each run replaces the browser evidence `playwright-report/epics.ndjson`, so `--grep` leaves the other scenarios without evidence |
| `npm run ci:check` | dependencies and `npm run check`, without the stack (CI `check` job) |
| `npm run ci:stack` | every scenario on one fresh stack: full run, `@slow`, browser proofs (CI `scenarios` job) |
| `npm run spec:status` | progress of the epics (`design/status.md`) |
| `npm run docs:review` | review one unit of the documentation with the agent `.github/agents/docs-reviewer.yaml` and print the issues it would file, without filing any (`ANTHROPIC_API_KEY` in `.env`); the `docs-review` workflow, started by hand (`gh workflow run docs-review`), files them, one unit per run, with the repository secret `ANTHROPIC_API_KEY`; its `dry-run` input only reports them |

## Agent states

| State | When |
|---|---|
| In progress | the assistant has started the agent (tool `start_agent`): its workspace `<name>/` exists in the `definitions` volume, without a definition |
| Draft | the assistant has submitted a valid definition (`<name>/<name>.yaml` in its workspace; submitting starts the agent when needed) |
| Ready | Paul declared it ready, to the assistant (tool `declare_agent_ready`) or in the factory; `.ready/<name>` keeps the fingerprint of the declared draft: a new draft puts it back to draft |
| Published | the agent registry offers a Ready deployment of it, whether the factory published it or not |

The factory relays through nginx `GET /api/agents[?state=<state>]`, `GET /api/to-do`, `POST /api/agents/<name>/ready`, `DELETE /api/agents/<name>`, `GET /api/company-tools[/<name>]`, `GET /api/agents/<name>/tools`,
`GET /api/tool-requests`, `GET|PATCH /api/tool-requests/<name>`, `GET /api/settings` and, for reading only, `GET /api/agents/<name>/files[/<path>]`. `CHAT_URL` (factory-api, `http://localhost:5175` by default) is the chat address: when empty,
the factory does not offer to open the chat (test service `factory-api-without-chat`).

## Company tools

A person of the IT (realm role `resource-admin`) prepares each company tool outside the factory, as a `CompanyTool` of the agent registry (kind added by
`packages/agent-registry/internal/companytool`, table `fabrique.company_tools`): `spec.title`, `spec.description`,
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
| the evaluator runner, in OpenBao (token `dev-evaluator-runner-vault-token`, `company-tools/data/*`) | the values of the tools of an agent under evaluation, at each evaluation |

A definition's toolset that carries access (type `mcp`, `api`, `openapi`, `a2a`, or an address, a command, headers,
an environment) must copy a company tool exactly, except `tools` and `instruction`; otherwise it is refused, as a key
of its own when a header or environment value names no variable. Publishing checks again that each tool is still
prepared and that each of its variables has a value in OpenBao. Which agents use a tool is read from the last accepted
definitions. The scenarios stand in for the IT as `jean`: his Keycloak token signs in to OpenBao (writes and deletes,
never reads).

The IT withdraws a tool by deleting its `CompanyTool`. On each publication, factory-api records the agent's company
tools in `.published/<agent>` of the definitions volume, outside every workspace. Every
`PUBLISHED_TOOLS_CHECK_INTERVAL_MS` (60 s by default, 2 s in the dev and test stacks), it compares them with the
`CompanyTool` names the registry still holds, whatever their state. An agent that lost one is withdrawn through the
deployer, loses its ready mark (it is a draft again) and keeps the reason, shown in `GET /api/agents` (`deactivation`)
until it is published again. An agent the deployer cannot withdraw is logged and tried again at the next round,
without holding back the others; a failed round (registry unreachable) is tried again as a whole. Publication, deletion
and deactivation of one agent run one after the other. At its first round, factory-api records the company tools of
each agent it published before it kept them, read from the agent's last accepted definition.

## Requested tools

When no company tool provides what an agent needs, the assistant requests the tool with the MCP tool
`request_tool {name, title?, description, agent}`. The request is a `CompanyTool` of the agent registry without a
toolset, labelled `la-fabrique.github.io/tool-state` (`requested`, `being-built`, `refused`) and annotated
`la-fabrique.github.io/needed-by` (the agents waiting for it, comma-separated). The catalog of company tools leaves
out every labelled tool. Before offering a request, the assistant reads the tools already requested with
`list_requested_tools` (name, description, state, agents waiting): when one serves the need, it adds the agent to it
with `request_tool` under that name instead of requesting it twice, and the tool's reply names the agents already
waiting. Under the name of a company tool, `request_tool` is refused: "already validated" when the tool is prepared
for one of the creator's teams (read from the token), otherwise "name taken", saying nothing of the tool.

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

1. the agent deployer withdraws the agent (`DELETE /agents/<name>`), published or not: an agent still starting is
   not in the registry yet, and the deployer stops its start. It removes the container, erases its token and revokes
   its LLM key, deletes its deployment in the registry and, once purged, its Agent declaration; nothing to do when
   the agent was never published. A deployer that does not respond refuses the deletion (503) and leaves the agent
   as it was (test service `factory-api-without-deployer`);
2. the agent is removed from the agents waiting for each requested tool; the request itself stays;
3. the workspace, its uid and its ready mark are removed, and `.deleted/<name>` remembers the deletion.

An agent the factory did not publish (`builder-assistant`) is refused (409). Deleting again finishes a deletion cut
short. While `.deleted/<name>` exists, `write_workspace_file` and `submit_agent_definition` tell the assistant the
agent was deleted rather than restarting it; `start_agent` under that name clears the mark.

### Agent uid

The factory names an agent by its name, but a name comes back once its agent is deleted. Each agent with a
workspace therefore has a `uid` (random UUID) in `.uids/<name>`, given by `start_agent`, or on first read for an
agent saved without a start or kept from before uids existed. Deleting the agent removes it; a new agent under the
same name gets another one. `start_agent` and `GET /api/agents` return it: a brick that keeps data about an agent
outside the factory (the evaluator first) keeps it under the `uid`, not the name. An agent published on the
platform that the factory never prepared has none.

## Agent workspace

Each agent has one folder, its workspace, in the `definitions` volume: the files the assistant writes for it
(need, scripts…) and its definition. The assistant acts on it through two MCP tools of factory-api:

- `start_agent {name}`: creates the workspace under a readable name (`Congés RH` becomes `conges-rh`); a name already
  taken is refused with a free one offered (`conges-rh-2`).
- `write_workspace_file {agent, path, content}`: writes or replaces a file, folders included. A path that leaves the
  workspace is refused, and so is `<name>.yaml`: the definition only goes through `submit_agent_definition`, which
  checks it.

Paul reads the workspace in the factory, at `/agents/<name>?file=<path>`, and never changes it there: factory-api
answers 405 to any method other than GET on `/api/agents/<name>/files`. `FACTORY_UI_URL` (factory-api,
`http://localhost:8081` by default) is the factory's address: the assistant gets the link of each file it writes, to
give it to Paul; when empty, it gets no link. A published agent mounts its workspace, read-only.

## Evaluating an agent

Evaluation is optional: the factory works without evaluator-api, and an agent is then declared ready and published
without an evaluation. `EVALUATION_REQUIRED=true` on factory-api attaches an evaluator (the development stack sets
it): only then does factory-api open its routes for evaluators, show the result, and refuse `declare_agent_ready` on a
failing example. Unset, those routes answer `404` without `unknown`, and no result kept from before counts. The factory never calls the evaluator: the evaluator reads the agent from the factory and
gives it the result.

Paul gives the assistant examples: a question and what the answer must say. Two MCP tools of evaluator-api, which the
assistant reaches with the same token it relays to factory-api (the `factory-api` scope names both audiences):

- `add_example {agent, question, expected}`: writes the example as a Docker Agent eval case in
  `<uid>/cases/<id>.json` of the `evaluations` volume, under the agent's uid, never its name: a published agent
  cannot read the expected answers, and a new agent under a deleted agent's name never gets its examples. The id comes
  from the question, so the same question replaces its example. After an evaluation, a changed example gives
  factory-api the last result again, out of date.
- `evaluate_agent {agent}`: has evaluator-runner evaluate the agent on its examples, keeps the report in
  `<uid>/results/` (timestamped report, and `last.summary` with the results and the fingerprints of the definition and
  examples evaluated), and gives factory-api the result. An example without a result fails. Its reply lists each
  example: passes, or fails with what the answer must say and why.

evaluator-api serves the evaluator's screens, read-only, with the person's token, which it relays to factory-api:
`GET /api/agents` (the agents factory-api shows the person, each with its number of evaluations and its last result),
`GET /api/agents/<name>/examples` (the examples and their last result), `GET /api/agents/<name>/evaluations` (every
evaluation, the latest first), `GET /api/agents/<name>/evaluations/<id>` (each example as it was evaluated: question,
expected answer, result, reason) and `GET /api/agents/<name>/examples/<question>` (one example in each evaluation). Each
evaluation keeps its summary in `<uid>/results/<id>.summary`, with the questions and expected answers of the time. Each
read of an agent from factory-api also forgets what it kept of a deleted agent of the same name, but only when
factory-api says it no longer knows the agent (`unknown: true`): any other refusal forgets nothing.

The evaluator UI signs the person in with its Keycloak client `evaluator-ui` (public, PKCE, http://localhost:8087 in
development); its token names both `evaluator-api` and `factory-api`, with the person's groups and realm roles.

Each web app leads to the other through its menu, from the address its container gets at start: `EVALUATOR_UI_URL`
for factory-ui, `FACTORY_UI_URL` for evaluator-ui, written into `/config.json` (an nginx template, the file system
staying read-only; the Vite server serves the same file in development). Empty, the link is left out: a factory
without an evaluator shows none. factory-api never gets the evaluator's address.

`GET /api/settings` of factory-api says `evaluation: true` only when an evaluator is attached. Otherwise factory-ui
shows nothing of the evaluation: no tab, its page leads back to the workspace, the home page asks no check on
examples, and factory-api answers `404` on `/api/agents/<name>/evaluation`. With one, the page of the last result
leads to the evaluator's screens.

factory-api, for evaluators, with the person's token (audience `factory-api`, role `agent-editor`):

- `GET /api/agents/<name>/to-evaluate`: the agent's uid, the digest of its last accepted definition, its LLM models and
  the names of its company tools, once checked as a publication does (still prepared, still for the creator's teams,
  access entered); `409` with the uid and the reason when it may not be evaluated, `404` when the factory does not know
  it.
- `PUT /api/agents/<name>/evaluation`: the result `{uid, definitionDigest, outOfDate, examples: [{question, expected,
  passed, reason}]}`, kept in `.evaluations/<agent>/result.json` of the definitions volume; `404` when the uid is no
  longer the agent's.

evaluator-api sends evaluator-runner (`EVALUATOR_RUNNER_URL`, contract
`design/architecture/contracts/agent-evaluator.openapi.yaml`) the agent by names and references, as a publication does:
the produced-agent image (`PUBLISHED_AGENT_IMAGE`), its workspace and the digest of its last accepted definition, its
LLM models, the names of its company tools, and the examples (`POST /evaluations`); it then reads the state until the
evaluation is `done` or `failed` (`GET /evaluations/{id}`), one minute longer than `EVALUATION_TIMEOUT_MS`, the
runner's own limit, so that a run the runner stops still gives its reason. Neither factory-api nor evaluator-api
reaches Docker nor reads a tool's access.

evaluator-runner refuses a workspace whose definition does not have that digest, reads the access of each company tool
in OpenBao, then runs `docker-agent eval`: one image per run from `EVALUATION_BASE_IMAGE` and the Docker Agent of the
produced-agent image, then each example in a container. Its `--container-runtime` is
`bin/evaluation-container-runtime.sh`: the `docker` CLI, except that each case runs like a published agent (agent's
folder of `DEFINITIONS_VOLUME` read-only, network `EVALUATION_NETWORK`, no capability, read-only root, no
`--privileged`). Each container gets the variables of the agent's tools (passed by name, never on a command line); a
tool variable the evaluation sets itself (`ANTHROPIC_API_KEY`…), or that the evaluator or the `docker` CLI reads
(`EVALUATION_NETWORK`, `HTTPS_PROXY`…), fails the evaluation. Neither a value of a tool's access nor the evaluation's
LLM key shows in a reason given back: it is masked, even in the judge's words. evaluator-runner reaches Docker through
`evaluator-docker-proxy` (containers, images and builds), on the `evaluator-docker` network it alone joins. Each case
and the judge (`EVALUATION_JUDGE_MODEL`) call the LLM at `LLM_BASE_URL` with the one key `EVALUATION_LLM_KEY`.
Evaluations are kept in memory: a restart loses those in progress.

Paul reads the last result at `/agents/<name>/evaluation` (`GET /api/agents/<name>/evaluation`); the agent list shows
`1 of 2 examples pass` next to an evaluated agent's state. A new definition, or a changed example the evaluator
reports, makes the result out of date. A last result with a failing example, even out of date, refuses
`declare_agent_ready`; an agent never evaluated can be declared ready. Deleting an agent deletes its result in the
factory; evaluator-api forgets its examples on its next read of that name.

With the LLM mock, every call with the evaluation key (`EVALUATION_API_KEY` of `dev-llm-proxy`) is an evaluation: a
judge request (with `output_config`) passes when the response holds the text quoted in the criterion, and the
evaluated agent answers the `evaluatedAnswer` of the active script (`answer-without-rtt`, `answer-every-example`), or
follows its `evaluatedReplies` (`evaluate-the-leave-balance`: calls `read_leave_balance` on the payroll software,
then concludes).
Both scripts also have the assistant evaluate the agent when Paul asks it first thing.

## Building an agent step by step

The assistant builds an agent in steps and waits for Paul's agreement before each next one: the name (`start_agent`
only once Paul agrees to it), the need, then the tools and the definition. The method of each step is a Docker Agent
skill in `packages/builder-assistant/skills/<step>/SKILL.md`, which the image installs in
`/home/docker-agent/.agents/skills/` (`skills: true` in `builder-assistant.yaml`). The first one, `need`, writes
`need.md` (who uses the agent, what it answers, what it must not do, its sources) with `write_workspace_file`, gives
Paul the link and asks him to check it. The last one, `examples`, starts once the factory accepts the definition: the
assistant offers examples (one the agent must not answer included), records with `add_example` only those Paul accepts
or gives with what the answer must say, has the agent evaluated, and fixes the agent, never the example, until all pass.

With the LLM mock, `finish-with-rh-documents` follows the accepted definition with the examples offer, and each of
Paul's answers selects its script: `accept-the-offered-example`, `decline-the-offered-example`,
`record-the-rtt-example`, `ask-what-the-answer-must-say`, `fix-the-agent-for-rtt` (new definition, evaluated again,
every example passing), `keep-the-rtt-example` (refuses to change what the example expects) and
`correct-the-rtt-example`.

With the LLM mock, `build-support-rh` (the default script) plays this conversation turn by turn: name proposed, agent
started, need written, tools offered, definition submitted. A message that changes the course selects its own
script before Paul sends it (`rename-conges-rh`, `add-rtt-to-the-need`, `propose-tools`, `refuse-google-drive`). When Paul asks for payroll data,
`offer-donnees-paie` offers to request the tool `donnees-paie` and records it once he agrees, `decline-donnees-paie`
requests nothing, and `join-donnees-paie`, chosen when the factory already lists `donnees-paie`, adds the agent to
that request.

The leave agent `conges` reaches the payroll software at `http://payroll.dev.internal/mcp`: `recap-conges` answers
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
references only (image `PUBLISHED_AGENT_IMAGE`, workspace reference and digest, AG-UI entry, LLM provider and models,
company tools, groups), never a secret, a path or a runtime detail. It then reads `GET /agents/<name>` until the agent
is `ready` at the requested `revision`, or `failed` with its reason: the agent is then offered in the chat.

- Paul chooses who uses the agent among the groups of `AGENT_GROUPS` (comma-separated; the `list_agent_groups`
  tool gives them): `publish_agent {name, groups?}` sends them to the deployer, which writes them in the
  `la-fabrique.github.io/groups` annotation, and leaves it out for everyone. Another group is refused; republishing
  replaces the groups.

- The deployer starts the container `<project>-agent-<name>` (hardened, read-only root) on the agents network, with
  only the agent's own folder of the definitions volume (`DEFINITIONS_VOLUME`), read-only: until the workspace
  travels as an OCI artifact, the package reference is that folder.
- For each start, the deployer draws two secrets that factory-api never sees: the AG-UI token (`AGUI_TOKEN`), written
  in OpenBao at `agent-tokens/<name>` where the chat reads it, and the agent's own LLM key, declared by its SHA-256 in
  the LLM key registry with the definition's models only. The agent reaches the LLM at the deployer's `LLM_BASE_URL`
  in the native variables of its provider (`ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL`; only Anthropic is supported).
  `dev-llm-proxy` accepts only these keys, plus the assistant's and the evaluations' fixed keys.
- For each start, the deployer also reads in OpenBao (`company-tools/<tool>`) the values the IT entered for the
  company tools the factory named, and gives them to the agent as environment variables, the names Docker Agent reads
  in `${env.NAME}`: nothing of the other tools. A tool without values in OpenBao, or whose latest version the IT
  deleted, needs none, as the factory reads it; a missing `company-tools` mount fails the start. A variable that two tools
  need, or that a platform variable already uses, fails the start.
- Once the container answers, the deployer declares the Agent (annotations `la-fabrique.github.io/published-by:
  factory` and `la-fabrique.github.io/auth: static`) and its Deployment on the registry's External runtime
  (`AGENT_REGISTRY_RUNTIME`, `external`), with the host `agent-<name>`.
- The revision is a hash of what the agent runs (image, workspace digest, entry, LLM, company tools), not of its groups:
  publishing again unchanged, with the same versions of its company tools' access (label `ai-build.tools-access`, a
  hash of the kv v2 versions, never of the values), keeps the running container, its token and its key, and only
  renews the declaration: an access the IT wrote again restarts the agent at its next publication. If the vault cannot
  be read, the declaration is still renewed and the publication fails, since the access may be stale. If the registry
  refuses it, the agent keeps running as it was. A new
  revision replaces the container only once its image is there and its LLM key declared: until then a failure leaves
  the running agent untouched. The previous LLM key is revoked once the new container answers.
- A newer request for the same agent, or its removal, stops the start in progress: only the last request decides
  what runs.
- The containers restart by themselves (`unless-stopped`) after a crash or a restart of the Docker host.
- An agent whose container stops or does not answer within `AGENT_START_TIMEOUT_SECONDS` (60 s by default) is removed
  with its secrets and its declaration, and the publication is refused with the reason (test service
  `factory-api-with-unstartable-agent`, which publishes from `alpine:3.22`). factory-api has the deployer withdraw an
  agent still not ready after `PUBLISHED_AGENT_READY_TIMEOUT_MS`, which stops its start.
- A name the factory did not publish (an Agent without the annotation) is refused, by factory-api and by the deployer.
- A registry or a deployer that does not respond refuses the publication. The scenarios call the `publish_agent` tool
  of the test services `factory-api-without-registry` and `factory-api-without-deployer` directly: the assistant only
  reaches `factory-api`.
- The deployer's state is the runtime's: a restarted deployer reads the running agents, their revision and address
  from their container labels.
- `scripts/remove-published-agents.sh` removes the agents' containers (`stack:down`, `stack:verify`,
  `<web app>:e2e`): Compose does not know them.
- In development the image is `ai-build-produced-agent:dev`, built locally by `npm run produced-agent:build`, and
  pulled by the deployer only when missing. Outside development, the CI pushes it to the company's image registry
  and the deployment pins its tag.

Three Compose files, loaded on top of each other, so that nothing simulated or test-only ships with the product:

| File | Contents | Loaded by |
| --- | --- | --- |
| `compose.yml` | The product's services only; the company's systems are reached at addresses from the environment | everything |
| `compose.dev.yml` | Stand-ins for the company's systems (`dev-*`, Keycloak, PostgreSQL), their wiring, ports on localhost | `stack:up`, tests |
| `compose.test.yml` | Scenario runners (`test-agent`, `factory-ui-e2e`, `evaluator-ui-e2e`), `factory-api-without-chat`, `factory-api-without-registry`, `factory-api-without-deployer`, `factory-api-without-evaluator` and `factory-api-with-unstartable-agent` | `stack:verify`, `<web app>:e2e` |

The agents the agent deployer runs live beside the platform, in its own Compose project `<project>-runtime`
(`compose.runtime.yml`, driven by `scripts/agent-runtime.sh`). Start order: runtime (`up`, creates the networks), then
platform, then `apply` (declares the External runtime, the company tools and the assistant to the registry, http://localhost:12122); stop order is the reverse. Two
networks: `agents` (the agents, the assistant, and `dev-llm-proxy` they call; the chat joins it) and `control` (the agent deployer and the Docker proxy only:
an agent never reaches the proxy). The platform adds `evaluator-docker` (evaluator-runner and `evaluator-docker-proxy` only). `stack:up`, `stack:down`, `stack:verify` and `factory-ui:e2e` follow this order.

A second stack starts beside a running one when its host ports are moved, in the shell or in `.env`: `KEYCLOAK_PORT`,
`FACTORY_UI_PORT`, `DEV_LLM_PROXY_PORT`, `AGENT_REGISTRY_PORT`, `OPENBAO_PORT`. They move the host port only: the scenarios, which run
inside the stack's network, and `scripts/agent-runtime.sh` follow them. Signing in from a browser works on the default
ports alone, as Keycloak issues its tokens for `keycloak.chat.local:8180` and accepts the factory on `localhost:8081`.

By default, the assistant talks to the LLM mock; `compose.real-llm.yml`, on top of `compose.dev.yml`, connects it to
Anthropic's API.
