---
name: Use the company settings
status: todo
milestone: F9
priority: 13
adr: [2, 4, 10, 19]
packages: [factory-api, factory-ui]
---

# Use the company settings

## Goal

Paul, agent creator, builds the product documentation agent, which needs the staging address and a token to write
to the product's repository. He is not technical: the company's IT declares these settings, variables and secrets,
each secret with the destination it is sent to, and the factory only lets a definition name those, plus the plain
variables of the agent itself. The factory handles their names, never the value of a secret, so that the way agents
run can change without changing these rules.

## Out of scope

- Declaring, changing or withdrawing a company setting: the IT does it in its own list (vision).
- Giving the settings to the published agent: epic "Give the settings to a published agent".
- Paul typing a secret: a secret always comes from the company settings.
- Requesting a setting the IT has not declared: a later epic, as for a missing tool.
- Several environments (staging, production).
- A secret not sent over the web, such as a database password or an SSH key.
- Offering the settings to Paul while he describes his agent: epic "Choose the agent settings".
- Linking an agent to a repository (git, clone, its files): a later epic.

## Business rules

- The factory lists the company settings, without the value of a secret
- The factory shows which agents use a company setting
- A definition that uses a setting the company has not declared is refused
- A secret is sent only to its destination
- A secret comes only from the company settings
- A secret never goes into the agent's instructions
- A variable of the agent does not take the name of a company setting
- The factory shows the settings an agent uses, without the value of a secret
- A company setting withdrawn since the agent was declared ready blocks its publication

## Open questions

- Every company setting is usable by any agent: should the IT keep a secret to some groups, so that an agent creator
  does not get, through his agent, every right the IT holds?
