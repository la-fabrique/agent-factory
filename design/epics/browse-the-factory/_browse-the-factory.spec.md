---
name: Browse the factory
status: done
milestone: F3
priority: 3
adr: [3, 5, 9, 20]
packages: [factory-ui, factory-api]
---

# Browse the factory

## Goal

Paul, agent creator, opens the factory to see what exists on the platform: the MCP servers that
his agents can use, and all the agents, in progress or published. From there, he goes to the chat, where he
describes a new agent with the assistant or chats with a published agent. The home page explains
this journey to him: first what he has to do, then his agents along their states, then the tools apart.

## Out of scope

- Creating, changing or publishing an agent: in the chat, with the assistant ("Describe an agent", "Publish an agent").
- Declaring an agent ready: epic "Prepare an agent".
- An agent's environments (development, production…): later.
- Adding or removing an MCP server from the registry.
- What a tool builder has to do with a request (build or refuse it): epic "Follow the tool requests".

## Business rules

- The factory leads to the company's chat
- The factory leads to the assistant to describe a new agent
- The factory leads to the company's other apps, each shown to the groups it is meant for
- The factory names the company's other apps in the person's language
- The factory lists the validated MCP servers
- The factory lists all the agents, with their state
- A published agent shows its new version, draft or ready
- A published agent opens in the chat
- The home page shows first what Paul has to do
- The home page chains the agent states, each leading to its agents
- The home page counts the tools apart from the agents

## Decisions

- Paul's to-do, one line per agent, in this order: an agent blocked by a refused tool (change it with the
  assistant), an agent waiting for a requested tool (follow the request), a draft agent to check on its examples.
  A blocked agent is not also listed as waiting.
- Each agent state on the home page says in one line what happens there: the journey is always explained, since
  the platform always has at least one agent (the assistant).
- The new version of a published agent is a discreet mark next to its state, like "Waits for": "new version"
  then a small "Draft" or "Ready" badge. The state stays "Published", so the state filter does not change; the
  evaluation mark follows, since it judges the new version, and a draft new version brings back "Declare ready".
- Requested tools are those requested or being built: a refused tool will never come, a validated one is counted
  with the validated MCP servers.

- The company's other apps come after the chat and the evaluator in the menu, in the order of the company's list. A
  link that is not a web address, or that has an unknown field, is refused when the factory starts.
- The company gives its texts per language, only those it wants: the name of its apps, or any text of the factory it
  replaces. A text missing in the person's language is the factory's own, then the link's fallback name; never the
  company's text in another language.
- Jean, of the IT, who only has the tool requests, sees the chat and the links to other apps: the assistant, the
  evaluator and the factory's other pages are for the agent creators. A person with the "reserved" page sees no link.

## Open questions

- Click on a draft or ready agent: open the chat with the assistant to resume the conversation
  where it was created? The factory does not keep conversations today.
- Who sees the factory: any signed-in person, or only agent creators?
- Should a ready agent appear in Paul's to-do, as an invitation to publish it in the chat?
