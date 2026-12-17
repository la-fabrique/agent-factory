---
name: Delete an agent
status: done
milestone: F5
priority: 10
adr: [5, 6, 8, 10]
packages: [factory-api, factory-ui, agent-registry]
---

# Delete an agent

## Goal

Paul, agent creator, started agents with the assistant that he no longer needs: one abandoned while he described it,
one published that nobody uses any more. He deletes them from the factory, so the list of agents only shows those that
matter, and a published agent he deleted is no longer offered in the chat.

## Out of scope

- Deleting an agent by asking the assistant: Paul deletes from the factory only.
- Restoring a deleted agent, or keeping it in a bin: a deletion is final.
- Withdrawing a published agent from the chat while keeping it in the factory: later, if needed.
- Rights on an agent (who may delete it): no one is identified; anyone signed in to the factory can delete any agent.
- The conversations people had with the agent in the chat: the chat keeps or removes them (vision).

## Business rules

- Paul deletes an agent from the factory, whatever its state
- Deleting a published agent removes it from the platform and the chat
- A platform agent that the factory did not publish is never deleted
- A deletion that fails leaves the agent as it was
- A requested tool stays when the agent that needed it is deleted
- The name of a deleted agent can be given again
- A new agent under a deleted agent's name is another agent
- The assistant cannot write in a deleted agent

## Decisions

- The factory asks Paul to confirm before deleting, and says what will disappear: the workspace and, for a published
  agent, its place in the chat.
- Deleting removes the workspace, the agent's state and, for a published agent, its deployment, its declaration in the
  agent registry and its token.
- At creation, the factory gives each agent an identifier that is never given again, and shows it wherever it
  describes the agent. A brick that keeps data about an agent outside the factory (the evaluator first) keeps it
  under this identifier, not the name: a new agent under a deleted agent's name never gets the deleted one's data.
  The factory itself still names an agent by its name. An agent created before the identifier existed gets one too.
- The assistant tells Paul when the agent he is building was deleted, rather than starting it again behind his back:
  starting it again is a new start, under a name Paul agrees to.

