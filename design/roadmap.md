# Roadmap

This document says in which order each product is built, and what each step lets us show.
It sets the intent, nothing more: progress is computed from the scenarios (`npm run spec:status`).

Two products, each with its milestones, plus the journeys that cross them. The chat, where Marie talks with the
agents, is Agent Chat, the deployer, which runs the published agents on the company's runtime, is Agent Deployer, and
the optional evaluator, which checks Paul's agent on his examples, is Agent Evaluator: all three are outside this
repository:

| Product   | Prefix | What the person experiences                                               |
| :-------- | :----- | :------------------------------------------------------------------------ |
| Builder   | B      | Paul describes his agent by chatting with the assistant.                  |
| Factory   | F      | The factory checks, keeps and publishes the agents; Paul follows them.    |
| Journeys  | J      | An end-to-end demo that crosses several products.                         |

A **milestone** is a demo. It is reached when all its epics are `done`. Within a product, a milestone
does not start until the previous one is reached, nor until a milestone it requires (from another
product) is reached, unless explicitly decided: `spec:status` flags it.

Each epic belongs to a single product: the one where the rule it describes lives. It declares its
milestone in its sheet (`milestone: F1`); its name appears in the milestone's list, word for word. An
epic listed without a folder in `design/epics/` is "to write" (skill `write-spec`).

Format:

```markdown
## <Product>

### <Prefix>n. <What the demo proves>

Demo: <who does what, end to end>.

Requires: <milestones of other products, or "nothing">.

Hypotheses to resolve: <Hn, with a link to design/architecture/README.md>.

Epics:

- <Exact name of the epic>
```

## Builder

### B1. Paul gets the definition of his agent by chatting

Demo: Paul describes "an agent that answers employees about leave", answers the assistant's
questions; the assistant suggests the validated MCP server "rh-documents" and shows him a definition.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Describe an agent

### B2. Paul checks what the assistant understood before it builds his agent

Demo: Paul describes the HR support agent; the assistant names it "support-rh" with his agreement, writes
the need it understood and gives him a link to read it in the factory. Paul adds "RTT too"; the
assistant fixes the need, and only once Paul agrees does it offer the "rh-documents" tool.

Requires: F4.

Hypotheses to resolve: none.

Epics:

- Check each step of the build

### B3. Paul requests the tool his agent is missing

Demo: Paul wants the HR support agent to give the leave balance from the payroll; no validated MCP server does it.
The assistant writes with him the request for the "donnees-paie" tool and sends it to the factory, where it appears
"Requested", needed by "support-rh".

Requires: F6.

Hypotheses to resolve: none.

Epics:

- Request a missing tool

### B5. Paul gives his agent the tools of his team

Demo: Paul, of the HR team, describes the agent that answers employees about their leave. The assistant offers him
the tool "Leave balances", which the IT prepared for the HR team, and never "Payroll data", kept for the payroll
managers; Paul agrees. The assistant never asks him for a key or an address. Julie, of the sales team, asks for the
leave balances: the assistant does not offer the tool, and proposes to request it.

Requires: F9.

Hypotheses to resolve: none.

Epics:

- Offer the tools of the team

### B6. Paul changes his published agent

Demo: the leave policy changes; Paul asks the assistant to change "support-rh". The assistant takes it up under the
same name, from its need; Paul adds "RTT too". While the new definition is a draft, Marie still talks with the
previous version in the chat; Paul declares it ready and publishes it, and the new version replaces the previous one.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Change an agent

### B7. Paul gives his agent a skill by explaining it

Demo: Paul explains to the assistant how to handle a maternity leave, step by step. The assistant offers to make it the
skill "maternity-leave" of "support-rh", writes it once he agrees and gives him a link to read it in the factory. Paul
adds a missing step, then publishes the agent; Marie asks about her maternity leave, and the agent follows the steps.

Requires: F4.

Hypotheses to resolve: none.

Epics:

- Give skills to an agent

### B8. Paul gives his agent a skill he already has (on hold)

On hold: not built, and its epic not written, until decided otherwise.

Demo: a colleague gave Paul the skill "maternity-leave" as files. Paul gives them to the assistant, reads the skill in
the factory and publishes "support-rh" with it; a skill the factory does not accept is refused, and Paul reads why.

Requires: B7.

Hypotheses to resolve: none.

Epics:

- Bring an existing skill

### B9. Paul loads his agent by asking the assistant

Demo: Paul asks the assistant to load "support-rh" from his git repository. The assistant asks him for the address,
the folder of the agent and the branch, the default one unless he chooses another, then gives him a link to read the
draft in the factory. For "suivi-paie", which uses a tool his team may not use, the assistant tells him why it is
refused.

Requires: F13.

Hypotheses to resolve: none.

Epics:

- Ask for an agent from a repository

## Factory

### F1. The factory keeps Paul's agent until he declares it ready

Demo: the factory refuses the definition that uses a non-validated MCP server, keeps the HR support
agent's definition as a draft, and Paul declares it ready.

Requires: B1.

Hypotheses to resolve: none.

Epics:

- Prepare an agent

### F2. The factory publishes Paul's agent on the platform

Demo: Paul asks the assistant to publish the HR support agent; it runs on the platform, is declared in
the agent registry and answers when someone writes to it. Published again unchanged, the same agent keeps replying;
a definition that cannot start, or a deployer that does not respond, leaves it unpublished, and Paul reads why.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Publish an agent
- Run the published agents

### F3. Paul follows his agents in the factory

Demo: in the factory, Paul sees the validated MCP servers and all the agents; the HR support agent goes
from draft to ready, then to published; a click on the published agent opens a conversation with it in
the chat.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Browse the factory

### F4. Paul follows his agent's workspace in the factory

Demo: the assistant starts the HR support agent under the name "support-rh"; it appears in the factory
"In progress" before any definition; Paul opens it and reads the files the assistant wrote, without
being able to change them.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Keep the agent workspace

### F5. Paul deletes an agent he no longer needs

Demo: Paul deletes an agent he abandoned while describing it, then a published agent; both disappear
from the factory, and the published one from the chat.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Delete an agent

### F6. Paul's agent waits for the tool he requested

Demo: in the factory, the "donnees-paie" tool is listed "Requested" next to the validated MCP servers, and the HR
support agent shows it waits for it and cannot be declared ready. Someone marks the tool "Being built", then
"Refused": the agent shows it is blocked. Requested again, then validated by the company, the tool no longer holds
the agent, which Paul declares ready.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Follow the tool requests
- Wait for a requested tool

### F7. The factory checks Paul's agent on his examples

Demo: in the factory, the HR support agent holds Paul's five examples. Evaluated, four pass and "How many RTT days do
I get?" fails, with why; Paul cannot declare the agent ready. After a new definition, all five pass and Paul declares
it ready.

Requires: F4.

Specified while F5 is in development: decided, F5 does not hold it.

Hypotheses to resolve: none.

Epics:

- Evaluate an agent

### F8. Paul chooses who uses his agent

Demo: Paul asks the assistant to publish the HR support agent; the assistant offers the groups the factory knows,
"human-resources", "it" and "executive-committee", and Paul picks "human-resources". In the chat, Marie, in human
resources, finds the agent; Jean, in IT, does not. Paul republishes it for "it": Jean finds it, Marie no longer does.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Choose who uses an agent

### F9. Paul's agent uses the tools the IT prepared for his team

Demo: the IT has prepared the tool "Leave balances" for the HR team and "Payroll data" for the payroll managers, and
entered the access each needs. Paul, of the HR team, sees "Leave balances" in the factory, not "Payroll data", and
never a key. The factory accepts the leave agent's definition that uses "Leave balances", and refuses the one that
uses "Payroll data" or a tool nobody prepared. The IT withdraws "Leave balances": the factory no longer publishes
the agent, and tells Paul why. Once published, the leave agent reaches the payroll software with the key the IT entered
for "Leave balances", never the key of "Payroll data", and the new key once the IT replaced it; the IT withdraws
"Leave balances": the factory deactivates the agent, and Paul builds it again from a draft.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Use the tools of the team
- Give their access to the tools of a published agent

### F10. Paul's agent goes through the factory with or without an evaluator

Demo: without an evaluator, Paul declares the HR support agent ready and publishes it, never evaluated. With one
installed, the evaluator reads "support-rh" from the factory and gives it "4 of 5 examples pass": the factory shows it
next to the agent, and Paul cannot declare it ready. After a new definition, the factory shows the result out of date.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Take the result of an evaluator

### F11. Paul goes back to a previous version of his agent

Demo: Paul published a new version of "support-rh" that answers badly about RTT. He sees the versions the factory
kept, each with its publication date, and puts back the previous one: Marie talks again with the version of last
month, under the same name, and Paul's new definition waits as a draft.

Requires: B6.

Hypotheses to resolve: none.

Epics:

- Go back to a previous version

### F12. Paul's agent uses the skills the IT prepared for his team (on hold)

On hold: not built, and its epic not written, until decided otherwise. The vision has the IT prepare tools only: to be
extended first.

Demo: the IT has prepared the skill "Maternity leave" for the HR team. Paul, of the HR team, sees it in the factory and
gives it to "support-rh"; Julie, of the sales team, does not see it.

Requires: B7.

Hypotheses to resolve: none.

Epics:

- Use the skills of the team

### F13. Paul loads an agent he keeps in a git repository

Demo: Paul keeps "support-rh" in a git repository, in its own folder: its need, its definition and its skill
"maternity-leave". He has it loaded: the factory checks it like any other agent and keeps it as a draft, with all its
files, which Paul reads before he declares it ready. "suivi-paie", which uses a tool his team may not use, is refused:
nothing is kept, and Paul reads why. A later change in the repository does not change the agent in the factory.

Requires: B7.

Hypotheses to resolve: none.

Epics:

- Load an agent from a repository

### F14. Paul updates his agent from its git repository

Demo: "support-rh" is published; Paul changed its need and its definition in his git repository. He has it updated: the
factory checks the new version like any other and keeps it as a draft, while Marie still talks with the published one.
A new version the factory refuses changes nothing, and Paul reads why.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Update an agent from its repository

### F15. Paul backs up his agent to the company's git repository

Demo: a platform administrator configured the git repositories "agents-backup" and "hr-agents" for the backups. From
the page of "support-rh", Paul backs it up: he chooses "hr-agents" and keeps the folder "support-rh" the factory
proposes; the factory copies its need, its definition and its skill "maternity-leave", unchanged, to the branch
"backup/support-rh" and gives him a link to the pull request. The agent stays published; the next backup reuses the
folder where the repository holds the agent. In a factory with no repository configured, the page does not offer the
backup.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Back up an agent to a repository

## Journeys

### J1. Paul creates and publishes his agent, which Marie uses in the chat (on hold)

On hold: not built, and its epic not written, until decided otherwise.

Demo: in the chat, Paul describes the HR support agent to the assistant, declares it ready and has it
published; Marie finds it in the chat, writes to it and gets a reply.

Requires: B1, F2.

Hypotheses to resolve: none.

Epics:

- Create and publish an agent
