---
name: Choose the agent settings
status: todo
milestone: B5
priority: 15
adr: [2]
packages: [builder-assistant, factory-api]
---

# Choose the agent settings

## Goal

Paul, agent creator, describes the product documentation agent, linked to the "acme/doc-produit" repository. He does
not know what a token is: the assistant offers him the company settings that serve the need, such as the token the IT
declared for the documentation repositories, telling him what it allows, and uses them only once he agrees. What only
Paul knows, such as the repository's name, the assistant turns into a plain variable of the agent.

## Out of scope

- Checking the settings of a definition and showing them: epic "Use the company settings"; giving them to the
  published agent: epic "Give the settings to a published agent".
- Requesting a setting the IT has not declared: a later epic, as for a missing tool.
- Linking an agent to a repository (git, clone, its files): a later epic.

## Business rules

- The assistant offers the company settings that serve the need
- A company setting is used only once Paul agrees
- The assistant turns what Paul knows into a variable of the agent
- The assistant never asks Paul for a secret

