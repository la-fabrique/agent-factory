<div align="center">

<img src="assets/hero.svg" alt="Agent Factory: agents that build agents. The open-source, sovereign agent factory for the enterprise." width="100%">

# Agent Factory

**Agents that build agents: an open-source, sovereign, self-hosted AI agent factory for the enterprise.**

Business experts create AI agents by chatting with an assistant. IT keeps control of the tools they use.
Everything runs on your own infrastructure, with the LLM you choose.

[![GitHub stars](https://img.shields.io/github/stars/la-fabrique/agent-factory?style=for-the-badge&logo=github&color=f5c36e)](https://github.com/la-fabrique/agent-factory/stargazers)
[![Status: under construction](https://img.shields.io/badge/status-%F0%9F%9A%A7%20under%20construction-e8590c?style=for-the-badge)](#roadmap)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-2d3c4b?style=for-the-badge)](LICENSE)
[![Website](https://img.shields.io/badge/website-agent--factory-f5c36e?style=for-the-badge)](https://la-fabrique.github.io/agent-factory/)
[![Built on Docker Agent](https://img.shields.io/badge/built%20on-Docker%20Agent-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://github.com/docker/docker-agent)

**[🌐 Website](https://la-fabrique.github.io/agent-factory/)** · [How it works](#how-it-works) · [Docker Agent](#powered-by-docker-agent) · [Features](#key-features) · [Sovereignty](#sovereign-by-design) ·
[Quickstart](#quickstart) · [Roadmap](#roadmap) · [Design partners](#become-a-design-partner)

</div>

> [!CAUTION]
> 🚧 **Under construction.** Agent Factory is a working prototype, not a product you can run in production
> yet. APIs, formats and screens will change. We are looking for **design partners** who share the vision: see
> [below](#become-a-design-partner).

## Why Agent Factory?

Every company wants AI agents. Two problems get in the way:

- **Building one takes a developer.** An HR, finance or support expert knows what the agent should do, but
  cannot build it and share it with colleagues alone.
- **Every hand-made agent is a security review.** Each one uses its own tools, runs its own way and needs to
  be checked one by one.

Agent Factory fixes both. It is a **factory of AI agents**: in the company chat, a **builder assistant**, which
is itself an agent, helps anyone create new agents. The factory checks every agent against the tools your IT
has approved, then publishes it for everyone, in a hardened container, on your infrastructure.

> *Paul, an HR specialist, writes to the assistant: "I want an agent that answers employees about paid leave."
> The assistant asks him two questions, suggests the "HR documents" tool approved by IT, and shows him what
> the agent will do. Paul declares it ready and asks the assistant to publish it. A minute later, Marie finds
> the agent in the company chat and asks her question.*

## How it works

<img src="assets/how-it-works.svg" alt="Five steps: describe the agent in chat, the factory validates it against approved tools, the expert approves it, the factory publishes it in a hardened container, employees use it from the chat." width="100%">

## Powered by Docker Agent

<p align="center">
  <a href="https://docker.github.io/docker-agent/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/docker-agent/docker-agent-logo-white.svg">
      <img src="assets/docker-agent/docker-agent-logo-black.svg" alt="Docker Agent" width="340">
    </picture>
  </a>
</p>

> *"Docker Agent is to AI agents what `docker run` is to containers."*
> — [Docker Agent documentation](https://docker.github.io/docker-agent/)

Agent Factory does not invent yet another agent runtime. Every agent it builds is a standard
[Docker Agent](https://docker.github.io/docker-agent/) definition, checked and run by Docker's open-source agent
runtime.

| What Docker Agent brings | How Agent Factory uses it |
|---|---|
| **Config, not code**: an agent is a YAML file with its model, instructions, tools and sub-agents. | The builder assistant is itself a Docker Agent agent, and it writes a plain Docker Agent YAML definition. |
| **Built-in tools + MCP**: filesystem, shell, fetch, memory, think, todo… and any MCP server. | Built-in tools run inside the agent's own container; MCP tools come from your approved registry. |
| **Multi-agent teams**: a coordinator delegates work to specialized sub-agents. | Agents can work as a team: sub-agents and handoffs within the same definition. |
| **Validation and serving**: `docker agent run --dry-run`, `docker agent serve a2a`. | Every definition is checked with `--dry-run` before it is kept as a draft; each published agent is served over A2A in its own hardened container. |
| **Any model**: Anthropic, OpenAI, Gemini, Bedrock, local models and many more providers. | Pinned Docker Agent version, upgraded on purpose. The definition stays portable: no lock-in. |

<sub>Agent Factory is an independent open-source project. It is not affiliated with, endorsed or sponsored by
Docker, Inc. Docker, Docker Agent and the Docker Agent logo are trademarks of Docker, Inc.</sub>

## Key features

| | Feature | What it means for you |
|---|---|---|
| 💬 | **Build agents by chatting** | Describe the agent in plain language. The builder assistant asks the right questions and writes the definition. No code, no YAML. |
| 🛡️ | **Approved tools only** | MCP tools must come from your MCP registry: the factory refuses any definition that uses a server IT has not approved. Built-in tools (shell, files) run only inside the agent's own container. |
| ✅ | **Draft → Ready → Published** | Every agent follows a clear lifecycle. A creator declares it ready; any new change puts it back to draft. |
| 📦 | **One hardened container per agent** | Each published agent runs in its own container: non-root user, read-only file system, no Linux capabilities, read-only definition, no host mount. |
| 🏛️ | **Web console for creators** | See every agent and its state, the approved tools, and open a conversation with a published agent in one click. *(in progress)* |
| 👥 | **Enterprise chat with SSO** | Employees talk to the company's agents with their own account (OpenID Connect, Keycloak). *(in progress)* |
| 🔌 | **Open standards everywhere** | Agents speak [A2A](https://a2a-protocol.org), tools use [MCP](https://modelcontextprotocol.io), LLMs use the Anthropic Messages or OpenAI Chat Completions API. |
| 🧩 | **Designed to plug into what you have** | Your MCP registry and agent registry (through an open API contract), your OpenID Connect provider, your LLM gateway. |
| 🌍 | **English and French UI** | The console and the chat follow the browser language. |

## Sovereign by design

<img src="assets/architecture.svg" alt="Architecture: the enterprise chat, the builder assistant, the agent factory and the published agents all run inside your infrastructure, next to your MCP registry and agent registry; agents call the LLM endpoint of your choice." width="100%">

- **Deploy anywhere.** On-premises, private cloud or a sovereign cloud: Agent Factory is a set of containers.
  No SaaS dependency.
- **Choose your LLM.** Any Anthropic- or OpenAI-compatible endpoint: a public provider, your LLM gateway, or a
  model you host yourself.
- **Your data stays yours.** Agents get their tools only from MCP servers you have approved, and nothing leaves
  your infrastructure except the calls to the LLM endpoint you chose.
- **No lock-in.** Open source under Apache-2.0, built on open standards (A2A, MCP, OIDC) and on
  [Docker Agent](https://github.com/docker/docker-agent), Docker's open-source agent runtime.

### What Agent Factory is, and is not

Agent Factory focuses on **creating, publishing and using agents**: the chat and the factory. It does not try to
be a full AI governance platform. Agent identity, usage limits and the audit of what published agents do belong to
the platform you already run, or to a later stage of this project (see the [roadmap](#roadmap)).

## Quickstart

Requirements: Docker with Compose, Node.js, and an Anthropic API key.

```bash
git clone https://github.com/la-fabrique/agent-factory.git
cd agent-factory

# The local identity provider answers on keycloak.chat.local
echo "127.0.0.1 keycloak.chat.local" | sudo tee -a /etc/hosts

echo "ANTHROPIC_API_KEY=<your key>" > .env
npm run stack:up    # factory console on http://localhost:8081, chat on http://localhost:5175
# the chat is Agent Chat: https://github.com/la-fabrique/agent-chat
```

Open the chat on http://localhost:5175, sign in as `paul` / `paul` (a demo account), pick the builder assistant
and describe the agent you need. Then follow it in the factory console.

More in the [developer guide](docs/development.md) and the [demo walkthrough](docs/demo/README.md).

## Roadmap

| Stage | Status |
|---|---|
| A business expert gets an agent definition by chatting with the assistant | ✅ done |
| The factory keeps the agent as a draft, refuses unapproved tools, until it is declared ready | ✅ done |
| The factory publishes the agent in a hardened container and registers it | ✅ done |
| The creator follows every agent in the factory console | 🚧 in progress |
| Employees talk to the company's agents in the enterprise chat, with SSO | 🚧 in progress |
| End-to-end: Paul creates and publishes his agent, Marie uses it in the chat | 🔜 next |
| Agent identity, usage limits, audit trail of agent actions | 💭 exploring, with design partners |

## Become a design partner

We are building Agent Factory with a few organizations that share the vision: **use Docker Agent to build agents
with agents, deploy them inside the enterprise, and keep control of the company's resources.**

As a design partner, you shape the roadmap, get early access to every milestone and direct contact with the
team.

👉 **[Introduce yourself in GitHub Discussions](https://github.com/la-fabrique/agent-factory/discussions)**:
tell us about your context, your agents and your constraints.

## Support the project

If you believe enterprises deserve a sovereign way to build AI agents, **[give us a star](https://github.com/la-fabrique/agent-factory/stargazers)**.
It helps other teams find the project and tells us we are on the right track.

## FAQ

<details>
<summary><b>What is Agent Factory?</b></summary>

Agent Factory is an open-source, self-hosted platform where business experts create AI agents by chatting with a
builder assistant, and publish them to the enterprise chat. The factory checks that each agent only uses MCP
tools approved by IT and runs each published agent in its own hardened container.
</details>

<details>
<summary><b>Is Agent Factory production-ready?</b></summary>

No. It is an early stage project. It is meant for evaluation, demos and design partners.
</details>

<details>
<summary><b>Which LLMs does it support?</b></summary>

Any LLM reachable through an API compatible with the Anthropic Messages API or the OpenAI Chat Completions API:
cloud providers, LLM gateways or self-hosted models. Today it is tested with Anthropic's API.
</details>

<details>
<summary><b>Can I run it on-premises or on a sovereign cloud?</b></summary>

Yes. Agent Factory is a set of containers with no dependency on a SaaS service. You run it where you want, next
to your identity provider, your MCP registry and your LLM endpoint.
</details>

<details>
<summary><b>How is it different from an AI governance platform?</b></summary>

Agent Factory covers the creation, publication and use of agents. It does not manage agent identity, usage
limits or audits: it plugs into the platform that does.
</details>

<details>
<summary><b>What is Docker Agent?</b></summary>

[Docker Agent](https://github.com/docker/docker-agent) is Docker's open-source runtime for AI agents defined in
YAML. Agent Factory uses it to run both the builder assistant and every published agent: each agent is a
standard Docker Agent definition. Agent Factory is an independent project, not affiliated with Docker, Inc.
</details>

## License

[Apache License 2.0](LICENSE). Agent Factory is an independent project, not affiliated with Docker, Inc.
Docker and Docker Agent are trademarks of their respective owners.

<div align="center">

**Agent Factory** · open-source AI agent factory · sovereign AI · self-hosted AI agents · enterprise AI agents ·
agent builder · no-code AI agents · Docker Agent · MCP · A2A

</div>
