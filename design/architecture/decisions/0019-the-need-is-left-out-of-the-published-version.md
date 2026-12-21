---
status: accepted
date: 2026-12-21
elements: [agentPublication, workspaceVolume]
supersedes: null
superseded-by: null
---
# 0019. The need is left out of the published version

## Context

[ADR 17](0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md) copies the
whole workspace on publication and names the version after all the files of the copy: any changed file replaces the
container. The need (`need.md`) now also keeps who the agent is published for. Paul publishes support-rh for `it`
instead of `human-resources`: only the need changed, yet the container would be replaced, its working files lost and
its conversations cut.

## Options considered

- **The need in the version**: nothing to exclude, but a change of groups restarts the agent, which does not read it.
- **The groups in a file outside the workspace**: the version stays the whole workspace, but Paul no longer reads his
  choice in the need, and the assistant needs one more tool to write it.
- **The need left out of the copy**: one file to exclude; the published version does not tell why it was built so.

## Decision

The copy made on publication leaves out `need.md`, at the root of the workspace. Every other file is copied and counts
in the version's fingerprint; the rest of ADR 17 is unchanged.

```
need.md: human-resources ──▶ it, same definition ──▶ same version ──▶ container kept, groups replaced
support-rh.yaml or a script changed              ──▶ new version  ──▶ container replaced
```

## Consequences

- Changing only the groups, or only the need, never restarts a published agent.
- A published agent cannot read its need.
- An agent published with its need in its version is replaced once, on its next publication.
