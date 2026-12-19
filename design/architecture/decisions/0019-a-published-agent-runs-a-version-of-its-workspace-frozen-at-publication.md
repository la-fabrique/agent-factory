---
status: accepted
date: 2026-12-19
elements: [agentPublication, workspaceVolume, deployerApi, producedAgent]
supersedes: null
superseded-by: null
---
# 0019. A published agent runs a version of its workspace frozen at publication

## Context

Paul changes an agent he published: the assistant writes a new need and a new definition in the same workspace, and
Paul's colleagues must keep talking with the published version until he publishes the new one. The published
container mounted the live workspace and served `<name>/<name>.yaml`, the file every new draft replaces: on its next
start (crash, host restart), it would run a draft nobody declared ready. Paul also wants each published version kept,
so that going back to a previous one becomes possible later.

## Options considered

- **Mount the live workspace**: nothing to copy, but a new draft reaches the running agent on its next start.
- **Move the draft out of the served file**: the published file is written only at publication, but the draft, the
  evaluation and the workspace screen change, and nothing keeps the previous versions.
- **Freeze a version at publication**: one copy per publication, every version kept, the draft untouched.

## Decision

On `publish_agent`, the factory copies the agent's workspace into `.versions/<name>/<digest>/` on the workspaces
volume, `<digest>` being the fingerprint of the definition declared ready. The copy happens before the deployer is
called; a version already copied is not written again. The folder sits outside every workspace (no agent name starts
with a dot), so a draft never reaches it.

The deployer contract does not change: the package's reference and digest name the version. The Docker deployer
mounts `.versions/<reference>/<digest>` read-only, and nothing else from the volume.

```
submit_agent_definition ──▶ support-rh/support-rh.yaml                  draft, not running
publish_agent           ──▶ .versions/support-rh/<digest>/  (copy)
                        ──▶ PUT /agents/support-rh { package: support-rh, <digest> }
Docker deployer         ──▶ mounts .versions/support-rh/<digest>/ read-only
```

## Consequences

- What runs is always the version declared ready and published, even after a restart.
- Previous versions stay on the volume; going back to one is not built yet.
- Deleting an agent deletes its versions with its workspace.
- The volume grows with each new version published; nothing prunes old ones.
- A version is named after the definition only: republishing after a change of `AGENTS.md` or a skill, the definition
  unchanged, copies nothing and the agent keeps the previous files, as the ready mark does
  ([P13](../README.md#open-points)).
- An agent published before this decision keeps mounting its live workspace until it is published again.
- The model shows the publication writing the versions in the volume, and the published agent reading its version.
