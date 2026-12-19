---
status: accepted
date: 2026-12-19
elements: [agentDeployer, deployerApi, agentPublication, agentRegistry, dockerProxy, dockerEngine, imageRegistry, producedAgent, vault, llmKeyRegistry, workspaceVolume]
supersedes: "0006"
superseded-by: null
---
# 0019. Published agents run a frozen version, named after its files, through an agent deployer, one per runtime

## Context

Publishing runs a ready agent and offers it in the chat. The company's agent registry lists the agents the chat
offers. Whoever starts containers holds the Docker API, which is as good as root on the host. Companies will run the
platform on several runtimes: Docker containers, Docker Sandboxes micro-VMs, Kubernetes. A company chooses one
runtime for its installation and runs only on it. Running an agent mixes runtime-neutral work (agent token, LLM key,
revisions) with what belongs to one runtime (volume, subpath, tmpfs, environment).

Paul changes an agent he published: the assistant writes a new need and a new definition in the same workspace,
while his colleagues keep talking with the published version until he publishes the new one. A new draft must never
reach the running agent, not even when it starts again (crash, host restart). Each published version is kept, so
that going back to a previous one becomes possible.

[ADR 6](0006-published-agents-run-a-frozen-version-through-an-agent-deployer-one-per-runtime.md) named a version
after the fingerprint of the definition declared ready, and did not copy a version that existed. Paul publishes
support-rh, the assistant rewrites a script without touching the definition, Paul publishes again: the folder exists,
nothing is copied, the revision is the same and the agent keeps the old script. A definition submitted between the
readiness check and the copy was also kept under the fingerprint of the one Paul approved. An agent published before
versions existed kept its container, mounted on the live workspace, when republished unchanged. The rest of ADR 6 is
kept as it was.

## Options considered

- **The factory runs the agents, through a runtime port**: one service, but the factory holds the runtime's
  credentials; building and running are not apart.
- **The registry runs them, one adapter per runtime**: one place knows what runs, but every runtime is code in the
  registry, the factory writes runtime details into each deployment, and the catalog the chat reads also holds the
  runtime's credentials.
- **A deployer per runtime, behind a contract**: one more service; the runtime changes by installing another
  deployer, and the factory knows only the contract.
- **Kubernetes as the only runtime**: standard tools, but neither micro-VMs through Docker Sandboxes nor plain
  containers, and a cluster for a few dozen agents ([H1](../README.md#hypotheses-to-confirm)).

What the published agent reads:

- **The live workspace**: nothing to copy, but a new draft reaches the running agent on its next start.
- **The draft moved out of the served file**: the published file is written only at publication, but the draft, the
  evaluation and the workspace screen change, and nothing keeps the previous versions.
- **A version frozen at publication**: one copy per publication, every version kept, the draft untouched.

What names a version:

- **The fingerprint of the definition declared ready**: the name is known before the copy, but a change of another
  file makes no new version, and the folder may hold a definition other than the one it is named after.
- **The fingerprint of all the files of the copy**: every publication is copied before its name is known; the same
  name always means the same files.

## Decision

An agent deployer, apart from the factory and the registry, runs the published agents. The factory calls it through
an OpenAPI contract ([agent-deployer.openapi.yaml](../contracts/agent-deployer.openapi.yaml)) that every deployer
serves: names and references only, no secret value, no path, no runtime detail. Changing the runtime is installing
another deployer; the first one runs Docker containers.

The deployer:

1. reads the agent's request (`PUT /agents/{name}`, idempotent per revision) and starts the agent its way;
2. declares the agent in the registry on its `External` runtime, with the address it answers at and its groups, and
   keeps that declaration true: ready, down, removed;
3. tells, once per installation, which guarantees it keeps (secret outside the agent, limited egress); the factory
   refuses an agent whose required guarantees are missing.

As run-side work kept out of the factory, the deployer draws the agent's token and LLM key, writes the token to the
vault and declares the key's hash ([ADR 8](0008-llm-configured-in-docker-agent-one-key-per-agent.md)).

On publication, before it calls the deployer, the factory copies the agent's workspace into
`.versions/<name>/<digest>/` on the workspaces volume, `<digest>` being the fingerprint of all the files of the copy
(path, size and content of each). Everything is read from the copy, never from the live workspace: the publication is
refused, and nothing kept, when the definition in the copy is not the one declared ready. The folder sits outside
every workspace (no agent name starts with a dot), so a draft never reaches it. The package's reference and digest in
the request name that version, and the revision changes with them. The factory still records the fingerprint of the
published definition, to tell a new version from the one that runs.

The Docker deployer, through a proxy that opens only the Docker API's container and image endpoints:

1. pulls the produced agent's image when it is missing, from the image registry, at the pinned tag;
2. starts one hardened container per agent ([ADR 7](0007-native-tools-in-hardened-container.md)), with the
   published version of the agent's workspace, `.versions/<reference>/<digest>`, read-only, and nothing else from the
   volume;
3. on republication, replaces the container.

```
factory-api ──copies support-rh/──▶ .versions/support-rh/<digest>/
factory-api ──PUT /agents/support-rh { package: support-rh, <digest> }──▶ agent deployer ──▶ runtime: support-rh
agent deployer ──token──▶ vault        agent deployer ──key hash──▶ LLM key registry
agent deployer ──"support-rh answers at <address>"──▶ agent registry ◀──reads── chat
Docker deployer ──containers, images──▶ docker-proxy ──▶ Docker ──pull──▶ image registry
Docker deployer ──mounts .versions/support-rh/<digest>/ read-only──▶ support-rh
```

## Consequences

- The factory has no runtime access for publication; only the deployer has
  ([R4](../README.md#accepted-risks)).
- The registry is a catalog: it runs nothing. An agent declared there is published, whoever declared it.
- The deployer writes the registry with a Keycloak token of its own client; the factory keeps a registry token to
  read it and to request company tools.
- What runs is always the version declared ready and published, even after a restart.
- The agent's workspace travels as one package by reference and digest; until that package exists, the Docker
  deployer reads the published version from the workspaces volume ([H3](../README.md#hypotheses-to-confirm)).
- Previous versions stay on the volume; going back to one is not built yet. Deleting an agent deletes its versions
  with its workspace. The volume grows with each new version published; nothing prunes old ones.
- Republishing after a change of any file (`AGENTS.md`, a skill, a script) makes a new version, and the deployer
  replaces the container. Republishing the same files keeps the version and the running agent.
- An agent published before versions existed, or under a version named after its definition, is replaced on its next
  publication: its package digest changes.
- The ready mark still follows the definition only: a change of another file leaves the agent ready
  ([P13](../README.md#open-points)).
- The registry's catalog is the list of published agents: when the company replaces its deployer, the factory reads
  the agents it published there and sends each one again to the new deployer. No other record to keep.
- Deployers are written in Go ([ADR 13](0013-agent-deployers-are-written-in-go.md)).
- A private image registry needs credentials on the deployer's side ([P10](../README.md#open-points)).
- The model shows the Agent Deployer system and the publication calling it, the publication writing the versions in
  the volume, and the published agent reading its version.
