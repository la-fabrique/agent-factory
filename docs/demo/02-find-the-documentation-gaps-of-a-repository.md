# Find the documentation gaps of a repository

> Jean, of the IT, prepares a GitHub tool for the `human-resources` team; Paul builds with the assistant an agent that
> lists what the documentation of a repository lacks, and Marie runs it from the chat. Neither sees a GitHub access.

## Steps

### 1. Start the stack

```bash
npm run stack:up # http://localhost:8081 shows the agent factory
```

Requirement: `ANTHROPIC_API_KEY=<key>` in `.env` at the root (not versioned); the assistant talks to the real
LLM.

**Result**: the command ends with `UI : http://localhost:8081, chat : http://localhost:5175`; the factory opens
once signed in as `paul` (password `paul`).

### 2. Describe the agent to the assistant

Factory http://localhost:8081, signed in as `paul`, then in the agent builder chat:

```
I want an agent that reads a GitHub repository and lists what its documentation lacks, in an issue of that repository.
```

**Result**: the assistant proposes the name `audit-documentation`, asks how the agent must work, then looks for a
tool that reads GitHub repositories and writes an issue. It finds none among the tools of Paul's team and offers to
request a tool named `github-repository`.

### 3. Request the missing tool

In the chat, agree to the request. Then, in the factory: **Tool registry** → **Requested tools**.

**Result**: the tool `Dépôts GitHub` is listed with what it must do (read the content of the GitHub repositories,
write one issue in the analysed repository, change nothing else), in the state **Requested**, needed by
`audit-documentation`.

### 4. Take the request in charge

Factory http://localhost:8081, signed in as `jean` (password `jean`): he sees the requested tools only. On
`Dépôts GitHub`: **Mark as being built**.

**Result**: the request is in the state **Being built**, still needed by `audit-documentation`.

### 5. Create the GitHub access

GitHub, as the IT: **Settings** → **Developer settings** → **Fine-grained tokens** → **Generate new token**.

| Field | Value |
| ----- | ------ |
| Repository access | **Only select repositories**: the repository to analyse |
| Contents | **Read-only** |
| Issues | **Read and write** |

Copy the token, then enter it in the vault as `jean`:

```bash
export GITHUB_PERSONAL_ACCESS_TOKEN='<token>'
export BAO_ADDR=http://localhost:8200
export BAO_TOKEN=$(curl -fsS http://localhost:8180/realms/agents/protocol/openid-connect/token \
  -d grant_type=password -d client_id=company-tools-cli -d scope=openbao -d username=jean -d password=jean |
  jq -r .access_token | bao write -field=token auth/jwt/login role=resource-admin jwt=-)
printf %s "$GITHUB_PERSONAL_ACCESS_TOKEN" |
  bao kv put -mount=company-tools github-repository GITHUB_PERSONAL_ACCESS_TOKEN=-
```

**Result**: `Secret Path` shows `company-tools/data/github-repository`, at `version 1`. Jean can write the access but
not read it back.

### 6. Prepare the tool

The request does not name Paul's team ([#38](https://github.com/la-fabrique/agent-factory/issues/38)): Jean asks
Paul, who answers `human-resources`. As `jean`, declare the tool for that team in the agent registry:

```bash
curl -fsS http://localhost:8180/realms/agents/protocol/openid-connect/token \
  -d grant_type=password -d client_id=company-tools-cli -d scope=agent-registry -d username=jean -d password=jean |
  jq -r .access_token |
  curl -fsS http://localhost:12122/v0/apply -H 'content-type: application/yaml' -H @<(sed 's/^/authorization: Bearer /') \
    --data-binary @- <<'YAML'
apiVersion: ar.dev/v1alpha1
kind: CompanyTool
metadata:
  name: github-repository
  annotations:
    la-fabrique.github.io/groups: human-resources
spec:
  title: "GitHub repositories"
  description: "Reads the content of the GitHub repositories and writes an issue in the analysed repository"
  toolset:
    type: mcp
    remote:
      url: https://api.githubcopilot.com/mcp/
      transport_type: streamable
      headers:
        Authorization: "Bearer ${env.GITHUB_PERSONAL_ACCESS_TOKEN}"
YAML
```

**Result**: the registry answers `"name":"github-repository"` with `"status":"configured"`. The tool names the
access by its variable, never by its value.

### 7. See the tool in the factory

Factory http://localhost:8081, signed in as `jean`: **Tool registry** → **Requested tools**. Then signed in as
`paul`: **Tool registry**.

**Result**: Jean has no requested tool left. Paul sees the tool `GitHub repositories` among the tools of his team,
with what it does and nothing of its access.

### 8. Resume the agent with the tool

Factory http://localhost:8081, signed in as `paul`, on the agent `audit-documentation`, in the agent builder chat:

```
The GitHub repositories tool is ready. Continue building the agent with it.
```

**Result**: the assistant finds the tool `github-repository` among the tools of Paul's team and writes the agent with
it. `audit-documentation` is in the state **Draft** and waits for no tool.

### 9. Declare the agent ready

Factory http://localhost:8081, signed in as `paul`, on the agent `audit-documentation`: **Declare ready**.

**Result**: `audit-documentation` is in the state **Ready**.

### 10. Publish the agent

Still as `paul`, on `audit-documentation`, in the agent builder chat:

```
Publish the agent for the human-resources group.
```

**Result**: `audit-documentation` is in the state **Published**.

### 11. Audit a repository from the chat

Chat http://localhost:5175, signed in as `marie` (password `marie`), with the agent `audit-documentation`:

```
Audit the documentation of the <repository> repository.
```

**Result**: the agent reads the repository, lists what its documentation lacks and opens one issue in that
repository on GitHub. Marie never sees a GitHub access.

## Key takeaways

- The assistant requests the tool it lacks; the IT prepares it once, for a team, and enters its access in the vault.
- Paul builds and publishes the agent by chatting; neither he nor Marie sees the GitHub access.
- The agent reads and writes only what the access the IT created allows: the content, and one issue per audit.

## Troubleshooting

- `npm run stack:up` ends with `curl: (22) The requested URL returned error: 401`: the Keycloak container was created
  before the last change of the development realm, and keeps its old realm. Recreate the stack:
  `npm run stack:down && npm run stack:up`.
