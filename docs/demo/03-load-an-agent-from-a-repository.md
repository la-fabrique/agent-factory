# Load an agent from a repository

> Alice, platform administrator, configures a GitHub repository once; Paul loads the agent `tests-review` from it:
> the factory copies its folder as it is, checks the agent and keeps it as a draft. Paul never sees the access.

## Steps

### 1. Start the stack

```bash
npm run stack:up # http://localhost:8081 shows the agent factory
```

Requirement: `ANTHROPIC_API_KEY=<key>` in `.env` at the root (not versioned); the assistant talks to the real
LLM.

**Result**: http://localhost:8081 and http://localhost:5175 both show the Keycloak sign-in page.

### 2. Enter the access of the repository

GitHub, as the platform administrator: **Settings** → **Developer settings** → **Fine-grained tokens** →
**Generate new token**.

| Field | Value |
| ----- | ------ |
| Repository access | **Public repositories**: read-only |

Copy the token, then enter it in the vault as `alice`, with the address of the repository:

```bash
export GITHUB_TOKEN='<token>'
export BAO_ADDR=http://localhost:8200
export BAO_TOKEN=$(curl -fsS http://localhost:8180/realms/agents/protocol/openid-connect/token \
  -d grant_type=password -d client_id=company-tools-cli -d scope=openbao -d username=alice -d password=alice |
  jq -r .access_token | bao write -field=token auth/jwt/login role=platform-admin jwt=-)
printf %s "$GITHUB_TOKEN" |
  bao kv put -mount=backup-repositories docker-agents-software-factory \
    address=https://github.com/la-fabrique/docker-agents-software-factory token=-
```

**Result**: `Secret Path` shows `backup-repositories/data/docker-agents-software-factory`, at `version 1`. Alice can
write the access but not read it back.

### 3. Configure the repository

Factory http://localhost:8081, signed in as `alice` (password `alice`): **Backup repositories** →
**Configure a repository**, then **Configure**.

| Field | Value |
| ----- | ------ |
| Name | `docker-agents-software-factory` |
| Address | `https://github.com/la-fabrique/docker-agents-software-factory` |

**Result**: the factory answers `The repository “docker-agents-software-factory” is configured` and lists it with
its address. The access is entered nowhere in the factory.

### 4. Load the agent

Factory http://localhost:8081, signed in as `paul` (password `paul`): **Load an agent**, then **Load the agent**.

| Field | Value |
| ----- | ------ |
| Repository | **docker-agents-software-factory** |
| Folder of the agent | `agents/tests-review` |
| Branch | empty: the default branch of the repository |

**Result**: the factory answers `The agent “tests-review” is loaded: it is a draft.` The agent takes the name of its
folder and opens at http://localhost:8081/agents/tests-review, in the state **Draft**.

### 5. See the loaded agent

Still as `paul`, on http://localhost:8081/agents/tests-review: the files of the agent.

**Result**: the 10 files of the folder `agents/tests-review` of the repository, unchanged: the definition, the skills
`tests-audit` and `tests-fix` with their scripts, and the scripts of the agent.

```
tests-review.yaml
.agents/skills/tests-audit/SKILL.md
.agents/skills/tests-audit/scripts/mutate.py
.agents/skills/tests-audit/scripts/run_tests.py
.agents/skills/tests-fix/SKILL.md
scripts/cleanup.sh
scripts/comment.sh
scripts/lib.sh
scripts/prepare.sh
scripts/publish_fix.sh
```

## Key takeaways

- A platform administrator configures a repository once and enters its access in the vault; Paul never sees it.
- Paul loads an agent with a repository and a folder: no model touches the files, they arrive as they are.
- A loaded agent is checked like any other, then kept as a draft, or not at all.
