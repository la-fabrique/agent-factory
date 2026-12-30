---
status: superseded
date: 2026-12-24
elements: [agentDeployer, agentPublication, producedAgent, imageRegistry]
supersedes: null
superseded-by: "0028"
---
# 0021. The agent deployer keeps the image the published agents run from

## Context

Every published agent runs from the same image, `produced-agent`: Docker Agent, and none of the agent's files. The
factory kept it, built it and named it in each request to the deployer, with the port and path it serves. Yet
[ADR 17](0017-published-agents-run-a-frozen-version-named-after-its-files-through-an-agent-deployer.md)
leaves running the agents to the deployer, and wants no runtime detail in the request.

## Options considered

- **The factory keeps the image and names it in each request**: one repository pins Docker Agent, but the factory
  decides a detail of the runtime, and must build an image it never runs.
- **The deployer keeps the image**: the factory knows only the agent, but two repositories pin Docker Agent.

## Decision

The `produced-agent` image is kept, built, tested and released by
[Agent Deployer](https://github.com/la-fabrique/agent-deployer), each release of the deployer running the image released
with it. The factory's request names no image, port or path: `engine` and `entry` leave it. In the contract, both stay
deprecated and ignored. The rest of ADR 17 is unchanged.

```
before  factory-api ──support-rh, version, image, port──▶ agent deployer ──▶ support-rh
now     factory-api ──support-rh, version──▶ agent deployer (knows its image) ──▶ support-rh
```

## Consequences

- The factory needs a deployer that knows its image: `0.1.0-alpha.3` or later.
- The factory no longer builds nor tests this image.
- The revision no longer covers the image: a new image alone does not replace a running agent.
- The revision of every agent already published changes once: its next publication replaces it, even unchanged.
- The factory checks a definition with its own Docker Agent, the agent runs on the deployer's. Both are at the same
  commit today; nothing keeps them so ([P20](../README.md#open-points)).
- The model shows the produced agent's image as released by Agent Deployer.
