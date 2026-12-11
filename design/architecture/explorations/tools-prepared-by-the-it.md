# Tools prepared by the IT

Memo to resume the work started on the epic "Use the company settings" (F9). It records what was decided, what was
learned and what is left to decide. Not a decision: the ADRs and the epics come after it.

## Why F9 was stopped

F9 made the company settings (variables and secrets, such as `GITHUB_TOKEN_DOC`) things the agent creator browses,
names and reads on his agent's page. The agent creator is not technical: a variable or a secret means nothing to him.
And any agent could use any setting, so a creator would get, through his agent, every right the IT holds.

## The model: two personas, two views

| Persona | Does | Sees |
|---|---|---|
| Agent creator (Paul, HR) | Gives his agent tools, by chatting with the assistant | Tools by their business name, only those of his team |
| IT (Inès) | Validates the tools, enters the access each needs, chooses the teams that may use it | Everything; a secret is entered or replaced, never shown again |

The creator works with **tools**, never with variables or secrets. The IT prepares each tool: it links a validated
tool to the passwords and addresses it needs, and to the teams allowed to use it. One piece of software can give
several tools: they differ by their access and their teams.

```
 Inès (IT)                                               Paul (HR team)
  │ payroll software                                       │ "an agent that answers employees about leave"
  │ ├─ tool "Leave balances"  read-only key, HR team ───┐  ▼
  │ └─ tool "Payroll data"    full key, payroll managers │  assistant offers "Leave balances" (his team's)
  │    keys entered once, never shown again             │  Paul agrees ──▶ the agent uses the tool by name,
  │                                                      │                 holds no key
  ▼                                                      │
 rules: validated tools, their access, their teams ─────┴─▶ factory checks them before publishing
                                                            deployer gives the access to the published agent

 Julie (sales) asks for leave balances ──▶ not offered: her team has no such tool ──▶ tool request (F6) ──▶ Inès
```

- No new vocabulary: "tool" for the creator. "Capability" and "preset" were discussed and left out.
- A plain value only the agent needs (a repository or folder name) is text the assistant writes in the agent, not a
  company rule.
- Who belongs to which team stays in the company's own lists (out of scope, vision).

## Example to use in the specs

GitHub was dropped: business teams do not use it. The example is the HR leave agent of the vision:

- Inès prepares "Leave balances" (payroll software, read-only API key, payroll API address) for the HR team, and
  "Payroll data" (full key) for the payroll managers only.
- Paul (HR) builds the leave agent: the assistant offers "Leave balances", never "Payroll data".
- A definition that uses "Payroll data" is refused for Paul. If Inès withdraws "Leave balances", or keeps it for
  another team, after Paul declared the agent ready, the agent is not published and Paul sees why.
- Published, the agent reaches the payroll API with the key Inès entered, without holding it.

## What the building blocks offer (pinned versions)

Docker Agent (commit `334966ca`):

- Remote MCP toolsets take `headers` with `${env.VAR}`, resolved on each request; `tools:` keeps a list of a server's
  tools. Docs: <https://docs.docker.com/ai/docker-agent/tools/mcp/>,
  <https://docs.docker.com/ai/docker-agent/configuration/overview/> (variable expansion).
- Secrets come from a provider chain (environment, `/run/secrets`, env file, 1Password `op://`):
  <https://docs.docker.com/ai/docker-agent/guides/secrets/>. The header is built inside the agent's process, so the
  agent holds the value; even `--sandbox` forwards tool secrets into the sandbox.
- Only `sbx` injects a credential at its egress proxy (kit `proxyManaged` / `inject`), experimental:
  <https://docs.docker.com/ai/docker-agent/configuration/sandbox/>.
- No users, groups or roles; no include of a toolset from another file; the `docker:` catalog is Docker's only.

agentregistry (fork `c750b8dd`):

- `MCPServer` has one `remote` with static headers, no `isSecret`, no variables; one prepared tool = one `MCPServer`.
- Any signed-in user reads every `MCPServer` in full: no secret may go in its headers.
- Our access hooks filter `Agent` and `Deployment` by the `la-fabrique.github.io/groups` annotation; extending them to
  `MCPServer` is our code (`packages/agent-registry/internal/access/`).
- The `Secret` kind is write-only, but no `MCPServer` can reference it.

Consequences:

- The secret goes through the platform once, when the IT enters it, into the vault, with a write-only path for
  whoever writes it; only the deployer reads it.
- Keeping the secret out of the agent needs an egress proxy that adds it to calls toward the tool (to build, or `sbx`).
- The assistant must not reach what writes the rules: it acts through the factory, so the brick where the IT enters
  secrets must not be reachable by it.

## Done in this branch

- Vision: the IT role, which defines on the platform the rules agents respect (validated tools, their access, the
  teams that may use each); out of scope reduced to "who belongs to which team". Commit `e94bfea`, not pushed.
- C4 drift on factory-api and factory-ui (`workspace.drift.md`), not yet decided:
  - unmodelled: publication → workspaces, Docker Agent CLI → workspaces, Docker Agent CLI → workspaces volume;
  - [ADR 3](../decisions/0003-validated-mcp-servers-declared-in-the-agent-registry.md),
    [ADR 24](../decisions/0024-the-agent-registry-requires-a-keycloak-token.md) and
    [ADR 25](../decisions/0025-publication-groups-listed-in-the-factory-configuration.md) still show the factory
    applying `Agent` to the registry, while the model has the deployer publish since
    [ADR 19](../decisions/0019-published-agents-run-through-an-agent-deployer.md);
  - two ADRs shared number 0015 and two 0016: the later pair is now 24 and 25.

## Decided since

- No screen for the IT in this repository, so no "IT" product in the roadmap. Inès works directly in OpenBao, which
  holds both the variables and the secrets of the tools. Products of the market were compared first: no MCP gateway
  or secret manager covers the whole need (IBM ContextForge comes closest, with its own users and teams on top of
  Keycloak; Infisical keeps OIDC sign-in for its paid plan).
- A tool is wider than an MCP server: any Docker Agent capability that an autonomous agent can use (API, OpenAPI,
  MCP, a command-line program…), with the variables and secrets it needs. One mechanism serves them all: the
  definition names a variable, `${env.VAR}`, and its value is given when the agent starts. See
  [Docker Agent capabilities for autonomous agents](docker-agent-capabilities.md).
- The IT is not told of a tool request for now: it sees the waiting requests in the factory (epic "Follow the tool
  requests"). Sending them to a channel, a mailbox for instance, comes later.
- A tool is a new kind of resource of the agent registry, `Tool`, next to `Agent`: business name, description,
  teams, the Docker Agent toolset it gives, its state when it is still a request. The registry already keeps the
  tool requests (an `MCPServer` with the `tool-state` label) and lets our package add a kind (`RegisterKind`; its
  integration test applies one through `POST /v0/apply`). Inès declares a tool by applying a file to the registry,
  and enters its values in OpenBao under the tool's name: no identifier of another sort. Not verified: the database
  table of a new kind, and our access filters on it.
- An agent is linked to its tools by its definition alone, no file is added to its workspace. The assistant copies
  the tool's toolset into the definition; the factory finds the tool back by the fields that carry access (type,
  address, headers, environment, command), and leaves the others (`tools`, `instruction`) to the assistant. A
  variable name belongs to one tool only, which the registry enforces: two tools of the same software have the same
  address and differ by their variables. A toolset that carries access and matches no tool of the creator's team is
  refused. When publishing, the factory gives the deployer the tools it found.
- OpenBao keeps a tool's values in a KV version 2 mount, at the tool's name. Tested on OpenBao 2.7.3, the version
  of the stack, through its CLI:
  - the IT, with `create` and `update` on `tools/data/*` and no `read`, writes and replaces a value and is denied
    when reading it back;
  - the factory, with `read` and `list` on `tools/metadata/*` and `read` on `tools/subkeys/*`, lists the tools,
    reads the names of their variables and their version, and is denied the values;
  - only the deployer gets `read` on `tools/data/*`.
  Not tested: the same in OpenBao's web interface, which the stack turns off today (`ui = false`), and the IT's
  sign-in through Keycloak (the documentation gives OIDC sign-in from the interface:
  <https://openbao.org/docs/auth/jwt/>).
- The IT may read a value back in OpenBao: writing without reading is possible, not required.
- A published agent holds the secrets of its tools, for now: accepted risk R8 of the
  [architecture README](../README.md#accepted-risks). The demo of D2 no longer promises that a chat user cannot get
  a secret. An egress proxy that adds the secret outside the agent is a later milestone; it changes where the value
  is added, not the model above.
- The teams of a tool say who may build an agent with it, not who may use the published agent: Paul (HR) opens the
  leave agent to every employee. Limiting an agent's audience to its tools' teams may come later, as a mark the IT
  puts on a sensitive tool.

## Done since

- Roadmap and epics rewritten on the leave example: F9 "Use the tools of the team", B5 "Offer the tools of the
  team", D2 "Give their access to the tools of a published agent". Every scenario is still to implement.

- Decisions recorded: [ADR 21](../decisions/0021-a-company-tool-is-a-companytool-resource-of-the-agent-registry.md)
  (replaces ADR 3), [ADR 22](../decisions/0022-a-requested-company-tool-is-a-companytool-without-a-toolset.md)
  (replaces ADR 12) and
  [ADR 23](../decisions/0023-the-access-of-a-company-tool-is-kept-in-the-vault-and-given-to-the-agent-at-start.md).
  The notion is named "company tool", kind `CompanyTool`, so it is never mixed with a Docker Agent toolset or a
  built-in tool; creators still read "tool". One catalogue: a validated MCP server and a requested tool are company
  tools too. Glossary, principles, risks and hypotheses of the architecture README follow.

- C4 model: the person `it` (declares the company tools in the agent registry, enters their access in the vault,
  follows the tool requests in the factory UI), the vault read by the publication and by the deployer, and the
  labels moved from "validated MCP servers" to "company tools". The ids `validatedMcpServers` and
  `validatedMcpCatalog` are kept, since the ADRs name them.

- C4 drift: the three unmodelled relationships are in the model. ADR 3 is superseded, so its drift is closed.

## Left to do

1. The C4 drifts left, both to decide: ADR 24 (registry token) and ADR 25 (publication groups) still show the
   factory applying `Agent`, which the deployer does since ADR 19; two ADRs shared number 0015 and two 0016: the later pair is now 24 and 25.
   `workspace.drift.md` dates from before these changes: run the skill `c4-drift` again once they are decided.
2. The earlier epics that show the validated MCP servers to every creator ("Browse the factory", "Describe an
   agent", the tool requests): rewritten on tools with teams while F9 is built, file by file, as the code moves from
   `MCPServer` to `CompanyTool`. Not before: their scenarios are implemented and keep the non-regression until then.
