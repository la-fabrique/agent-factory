---
status: accepted
date: 2026-12-30
elements: [agentDeployer, agentPublication, producedAgent, imageRegistry]
supersedes: "0021"
superseded-by: null
---
# 0028. The deployer contract no longer names the image nor its entry

## Context

[ADR 21](0021-the-agent-deployer-keeps-the-image-the-published-agents-run-from.md) gave the `produced-agent` image to
the agent deployer. The factory's request stopped naming the image, its port and its path, but the contract kept
`engine` and `entry`, deprecated and ignored. Agent Deployer `0.1.0-alpha.6` removes both from its contract.

## Options considered

- **Keep both fields, deprecated, in the factory's copy of the contract**: nothing to change, but the copy differs
  from the contract the deployer serves.
- **Remove them**: one contract on both sides; the factory already sends neither.

## Decision

`engine` and `entry` leave the contract. The rest of ADR 21 stands: the `produced-agent` image is kept, built, tested
and released by [Agent Deployer](https://github.com/la-fabrique/agent-deployer), each release of the deployer running
the image released with it, and the factory's request names no image, port or path.

```
before  contract: { package, engine (ignored), entry (ignored), … }     factory sends { package, … }
now     contract: { package, … }                                        factory sends { package, … }
```

## Consequences

- The factory's request does not change: no agent already published is replaced.
- The factory's copy of the contract is the one of the deployer it runs with, `0.1.0-alpha.6`.
- The factory checks a definition with its own Docker Agent, the agent runs on the deployer's: nothing keeps them at
  the same version ([P20](../README.md#open-points)).
- The model does not change: it already shows the produced agent's image as released by Agent Deployer.
