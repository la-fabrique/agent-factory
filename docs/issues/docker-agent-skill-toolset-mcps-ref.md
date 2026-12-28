# Issue opened on docker/docker-agent

Opened as [docker/docker-agent#5422](https://github.com/docker/docker-agent/issues/5422); the text below is a copy. On
our side, the factory accepts a root toolset whose `ref` names an entry of `mcps:`, even when a fork skill uses it.
Until we run a released version that fixes the defect, that skill looks for its tool in the Docker MCP Catalog instead
of using the company tool.

---

**Title:** Fork skill `toolsets`: `ref` to an `mcps:` entry is looked up in the Docker MCP Catalog instead

## Description

A top-level toolset can refer to an entry of `mcps:` with `{type: mcp, ref: <name>}`. This works when an agent pulls the
toolset in with `use_toolsets`. When a fork skill pulls in the same toolset with `toolsets`, the `ref` is never resolved
against `mcps:`: it is looked up as a server name in the Docker MCP Catalog.

- If the catalog has no server with that name, the skill runs without the toolset, with only a load warning.
- If the catalog has a server with that name, the skill gets that server instead of the one declared in the file. This
  is a silent switch to another MCP server, which matters when the file is meant to use only approved servers.

## Steps to Reproduce

The `github` entry below is the one from the documentation of
[reusable MCP servers](https://docs.docker.com/ai/docker-agent/configuration/overview/#reusable-mcp-servers-mcps). The
Docker MCP Catalog also has a server named `github`, which is a different one: the `mcp/github` container image.

```yaml
mcps:
  github:
    remote:
      url: https://api.githubcopilot.com/mcp
      transport_type: sse

toolsets:
  code:
    type: mcp
    ref: github

agents:
  root:
    model: anthropic/claude-sonnet-5-5
    description: Answers questions about our repositories.
    instruction: Answer the question.
    use_toolsets: [code]          # gets https://api.githubcopilot.com/mcp
    skills:
      - name: triage
        description: Triage the open issues of a repository.
        context: fork
        toolsets: [code]          # gets the catalog's "github" server (mcp/github)
        instructions: List the open issues and group them by topic.
```

1. Load this file: the agent gets the remote server declared in `mcps:`, but the skill `triage` gets the `mcp/github`
   server of the catalog, for the same `code` toolset.
2. Rename the entry and its `ref` to a name the catalog does not have, such as `our-github`: the toolset of the skill
   now fails to load, while the agent still works.

## Expected Behavior

The skill gets the server declared in `mcps:`, like the agent. The documentation of
[reusable toolsets](https://docs.docker.com/ai/docker-agent/configuration/overview/#reusable-toolsets-toolsets) says
that shared toolsets "can contain `{type: mcp, ref: <name>}` references", and
[skills](https://docs.docker.com/ai/docker-agent/features/skills/#scoping-a-fork-skills-tools) mention no exception.

## Actual Behavior

The skill gets the `github` server of the Docker MCP Catalog, and the `mcps:` entry is ignored.

## Docker Agent version

v1.174.0 (latest release)

## Additional context

Found by reading the code of v1.174.0:

- `pkg/config/mcps.go`: `resolveMCPDefinitions` only goes through `cfg.Agents[].Toolsets`. The entries of
  `cfg.Toolsets` keep their raw `ref`. Agents are not affected, since `resolveToolsetDefinitions` copies the shared
  toolsets onto them first.
- `pkg/teamloader/teamloader.go:1146`: `forkSkillToolSets` reads the toolset from `cfg.Toolsets` and passes it as is to
  `registry.CreateTool`.
- `pkg/tools/mcp/mcp.go:70`: any remaining `ref` goes through `gateway.ParseServerRef`, which accepts a name without the
  `docker:` prefix, then `gateway.ServerSpec` looks it up in the catalog.

Suggested fix:

1. Resolve the `mcps:` references of `cfg.Toolsets` too, in `resolveMCPDefinitions`, with the same error when the entry
   does not exist.
2. As a safeguard, refuse in `createToolSet` a `ref` without the `docker:` prefix, so that an unresolved name never
   reaches the catalog.

`resolveRAGDefinitions` may need the same check for `type: rag` toolsets used by a fork skill.
