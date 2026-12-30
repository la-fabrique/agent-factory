# Demo

Demo walkthroughs, one file per scenario, to play in order (skill `write-demo`).

## Common requirements

- Docker with the Compose plugin, Node.js (for `npm run`).
- The OpenBao CLI `bao` (a `tar.gz` of the [releases](https://github.com/openbao/openbao/releases), same version as
  the `openbao` image of `compose.dev.yml`) and `jq`, for the steps where the IT enters an access in the vault.

## Scenarios

1. [Create and publish an agent](01-create-and-publish-an-agent.md)
2. [Find the documentation gaps of a repository](02-find-the-documentation-gaps-of-a-repository.md)
3. [Load an agent from a repository](03-load-an-agent-from-a-repository.md)
