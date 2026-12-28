---
name: Give skills to an agent
status: done
milestone: B7
priority: 18
adr: [2, 4, 17]
packages: [factory-builder-agent, factory-api, dev-llm-proxy]
---

# Give skills to an agent

## Goal

Paul, agent creator, knows procedures his HR support agent must follow step by step, such as how to handle a maternity
leave. He explains one in the chat; the assistant writes it as a skill, which the agent uses only when a question
calls for it. Paul reads it in the factory, and it is published with the agent.

## Out of scope

- Giving a skill Paul already has, as files: epic "Bring an existing skill" (B8).
- Skills the IT prepares for the teams: epic "Use the skills of the team" (F12).
- Scripts in a skill: the assistant writes instructions only.
- Removing a skill from an agent: later, the assistant cannot delete a file of the workspace.
- Loading the skills in the running agent: the agent-deployer repository, which runs it.

## Business rules

- The assistant writes a skill only once Paul agrees to it
- Paul reads the skill in the factory from a link the assistant gives him
- Paul's corrections go into the skill
- The assistant writes the definition only once Paul agrees with the skill
- The skills are published with the agent

## Decisions

- One skill is one file of the agent's workspace, `.agents/skills/<skill>/SKILL.md`: the folder Docker Agent loads
  natively ([Skills](https://docs.docker.com/ai/docker-agent/features/skills/)). The definition turns them on with
  `skills: true`.
- Taking up an agent gives the assistant its skills too, not only its need and definition: writing a file replaces it
  whole.
- The assistant's method for writing a skill is itself one of its skills, like the need.

## Open questions

- The published agent works in `/work`, while its files are mounted in `/definitions`: Docker Agent looks for skills
  from its working directory, so it should not find them. Read in the code, not tested; to fix in the agent-deployer
  repository before the demo of B7 ([issue 12](https://github.com/la-fabrique/agent-deployer/issues/12)).
- Does a skill changed after the agent is ready put it back to draft? Today only a new definition does
  ([P13](../../architecture/README.md#open-points)).
- A definition can also load skills from a public address, which Paul never read and which may change after
  publication. Must the factory refuse it?
