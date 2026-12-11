---
status: accepted
date: 2026-12-11
elements: [deployerApi]
supersedes: null
superseded-by: null
---
# 0020. Agent deployers are written in Go, in one shared codebase

## Context

[ADR 19](0019-published-agents-run-through-an-agent-deployer.md) has one agent deployer per runtime and left its
language open. The first one runs Docker containers; Docker Sandboxes micro-VMs and Kubernetes come later. Every
deployer does the same runtime-neutral work: serve the contract, draw the agent's token and write it to the vault,
declare the LLM key's hash, declare the agent in the registry. Only starting and stopping the agent differs.

The backend is TypeScript by default; Go is used only where a library imposes it (the registry, built on
agentregistry). Today's Go Docker code lives in the registry fork, bound to agentregistry's runtime adapter
interface.

## Options considered

- **TypeScript**: the project's default, with the `domain-service` archetype and the Keycloak code of factory-api;
  each runtime has an official TypeScript client (`@docker/sandboxes`, `@kubernetes/client-node`), but no mature
  library to pull an OCI artifact.
- **Go**: the reference library of each runtime is Go (`docker/sandbox-sdk`, client-go, oras-go for the workspace
  artifact); one codebase shares the runtime-neutral work across every deployer; a second backend language to keep.
- **Rust**: good clients (kube-rs, oci-client), but a third language and nothing to reuse.

## Decision

The agent deployers are written in Go, in one codebase: a runtime-neutral core (contract, token, vault, LLM key,
registry declaration) and one runtime adapter per deployer, the Docker one first. Each installation still runs a
single deployer, built for its runtime.

Today's Docker code in the registry fork is reused where it fits (Docker Engine calls, secrets), not moved as is: it
implements agentregistry's adapter interface, which the deployer does not.

## Consequences

- A new runtime is a new adapter in the same codebase, with its reference Go library; the core is not written again.
- Go becomes a backend language of its own, not only for the registry: the rule "TypeScript unless a Go library
  imposes Go" gains the deployers as an exception.
- Nothing is shared with factory-api: Keycloak access, the contract's types and the acceptance steps' clients are
  written again in Go or generated from the contract.
- The deployer needs an archetype: `go-service` covers an embedded Go library and its extensions, not a standalone
  service.
- The model shows Go as the technology of the Docker deployer.
