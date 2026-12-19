---
status: accepted
date: 2026-12-11
elements: [deployerApi]
supersedes: null
superseded-by: null
---
# 0013. Agent deployers are written in Go, in one shared codebase

## Context

[ADR 6](0006-published-agents-run-a-frozen-version-through-an-agent-deployer-one-per-runtime.md) has one agent deployer per runtime. The first one runs Docker containers; Docker Sandboxes micro-VMs and Kubernetes come later. Every
deployer does the same runtime-neutral work: serve the contract, draw the agent's token and write it to the vault,
declare the LLM key's hash, declare the agent in the registry. Only starting and stopping the agent differs.

The backend is TypeScript by default.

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

## Consequences

- A new runtime is a new adapter in the same codebase, with its reference Go library; the core is not written again.
- Go is a second backend language: the deployers are the exception to the TypeScript rule.
- Nothing is shared with factory-api: Keycloak access, the contract's types and the acceptance steps' clients are
  written again in Go or generated from the contract.
- The deployers follow the `go-service` archetype.
- The model shows Go as the technology of the Docker deployer.
