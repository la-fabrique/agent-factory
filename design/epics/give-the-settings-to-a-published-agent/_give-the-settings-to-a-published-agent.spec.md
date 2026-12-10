---
name: Give the settings to a published agent
status: todo
milestone: F9
priority: 14
adr: [19]
packages: [factory-api, agent-registry]
---

# Give the settings to a published agent

## Goal

Paul publishes the product documentation agent, which uses the staging address and the documentation token. The
published agent must be able to use them, while anyone who talks with it in the chat, or a prompt it reads, can never
get the value of the token nor send it elsewhere. The factory asks for the settings by their names; where the agents
run gives the values, so that a container today and a micro-VM tomorrow keep the same rules.

## Out of scope

- Which settings an agent may name, and showing them: epic "Use the company settings".
- Several environments (staging, production).
- Acting with the identity of the person who talks with the agent instead of a company secret (vision: the identity
  of published agents is out of scope).

## Business rules

- The published agent uses each setting it names
- The published agent never holds the value of a secret
- The published agent reaches only the destinations of its tools and secrets
- A new value of a company setting reaches the agent at its next publication at the latest
- A company setting withdrawn since the agent was declared ready blocks its publication

## Open questions

- An agent under evaluation that uses "GITHUB_TOKEN_DOC" writes to the real repository: does an evaluation get the
  company secrets, none of them, or only those the IT marks for evaluations?
- A company setting withdrawn while the agent is published: does the agent stop, or keep running and fail where it
  uses it?
- The company's runtime cannot keep "never holds a secret's value" or "reaches only the destinations": is the
  agent refused, or must every runtime keep both rules?
