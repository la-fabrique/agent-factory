# Vision

## Problem

Business experts know, step by step, the work they want to automate, but they lack the technical
skills to build an agent for it. Today they cannot build one and make it available to their
colleagues without calling in a developer, and that takes time.

Improving an agent afterwards is just as hard: nobody knows whether a change makes the agent better
or worse.

Making these agents safe and compliant with company rules is expert work too. Each hand-made agent
is a special case that security must review.

## Proposal

A **builder** to create an agent in minutes, check that it answers well and keep improving it,
within the company rules. With it, people:

- **build**: they describe the agent they need; the builder asks questions and builds it;
- **evaluate**: when the company installs evaluation, they check on their own examples that the
  agent answers well before publishing it;
- **evolve**: they change a published agent; when evaluation is installed, the new version is
  evaluated again before it replaces the previous one. Every published version is kept: if the new one answers worse, they put back a previous one.

The builder is itself an agent, provided with the platform and ready to use from day one. It does
not define the company rules: it relies on the tools the company's IT has validated, and only offers
those the agent creator's team may use.

The **IT** defines on the platform the company rules that agents must respect: it validates the tools
and prepares each one for the agents, entering the passwords and addresses the tool needs, which
agent creators never see, and choosing which teams may use it.

The **factory** checks every agent against these rules before publishing it: an agent that uses a
tool the company has not validated, or that its creator's team may not use, is never published. It
shows what exists: the agents, in preparation or available, and the tools they can use. What a
published agent does afterwards is controlled elsewhere.

The platform is **sovereign**: a company deploys it on its own infrastructure, without depending on
any vendor. It is built from open-source building blocks, so no third party can lock it in.

Example: Paul writes to the builder "I want an agent that answers employees about leave". The
builder asks him two questions and suggests the "HR documents" tool validated by the company. Paul
also wants payroll data; the builder tells him his team has no such tool and who to ask: the IT
prepares one for the payroll managers only, with the access it needs, never shown to Paul. Paul tries
the agent on five questions his team often asks: one answer is wrong, he tells the builder, which
fixes the agent. All five pass; Paul publishes it. A month later, the leave policy changes: Paul
updates the agent and the two examples the new policy changes; all pass and the new version
replaces the old one. A week later, an employee reports a wrong answer about RTT: Paul puts back 
last month's version at once, and his colleagues use it while he fixes the new one.

## For whom

| Role          | What they expect                                                            |
| :------------ | :--------------------------------------------------------------------------------- |
| Agent creator | Build, evaluate and improve an agent by chatting, without technical skills.        |
| IT            | Define the rules agents respect: the validated tools, their access, who uses each. |

## Out of scope

- Who belongs to which team: the company keeps it in its own lists.
- The chat where colleagues talk with published agents: an existing one is used, not built here.
- Control over what published agents do: their identity, their usage limits, the tracking of their
  actions.
- Teams of agents working together.

## Trade-off principles

1. **Rules before speed**: an agent that breaks a company rule is never published, even if it works.
2. **Sovereign**: nothing that ties the company to a vendor it cannot replace.
3. **Fast and simple**: the shortest, smallest path from Paul's need to a published, evaluated
   agent.
4. **Reuse first**: what already exists and is shared, open source first, comes before what we
   would invent.
