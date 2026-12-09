---
status: accepted
date: 2026-12-03
elements: [assistant, producedAgent]
supersedes: null
superseded-by: null
---
# 0007. Native tools allowed, each agent in a hardened container

## Context

Docker Agent's native tools (`shell`, `filesystem`…) make agents useful, and the builder's own prompt relies on them.
They also let an agent run any command where it runs. Docker Agent's `serve` does not run in Docker Sandboxes yet.

## Options considered

- **No native tools**: safe, but much weaker agents and a builder prompt to rewrite.
- **Native tools on the host**: simplest, but an agent can reach anything the host can.
- **Native tools in a hardened container**: the tools stay, their reach is the container.

## Decision

Native tools are allowed by default. Every agent, the assistant included, runs in its own container: image user
(non-root), read-only root filesystem, writable tmpfs only, no capability, `no-new-privileges`, no host mount. A
produced agent mounts only its definition folder, read-only, and joins only the runtime's agent network.

## Consequences

- An agent's commands stay inside its container, which isolates less than a VM ([R2](../README.md#accepted-risks)).
- With `shell`, an agent reaches anything on its network, beyond its definition ([R1](../README.md#accepted-risks)).
- Moving to Docker Sandboxes when `serve` supports them is open ([P2](../README.md#open-points)).
