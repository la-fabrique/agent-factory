# Roadmap

This document says in which order each product is built, and what each step lets us show.
It sets the intent, nothing more: progress is computed from the scenarios (`npm run spec:status`).

Three products, each with its milestones, plus the journeys that cross them. The chat, where Marie talks with the
agents, is Agent Chat, outside this repository:

| Product  | Prefix | What the person experiences                                               |
| :------- | :----- | :------------------------------------------------------------------------ |
| Builder  | B      | Paul describes his agent by chatting with the assistant.                  |
| Factory  | F      | The factory checks, keeps and publishes the agents; Paul follows them.    |
| Deployer | D      | The deployer runs the published agents on the company's runtime.         |
| Journeys | J      | An end-to-end demo that crosses several products.                         |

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

### B4. Paul checks his agent on his examples

Demo: the assistant offers Paul examples for the HR support agent, each with what the answer must say; Paul accepts
four, declines one and adds "How many RTT days do I get?". The assistant has the agent evaluated: the RTT example
fails. Paul tells the assistant the rule; it fixes the agent, has it evaluated again, and all of them pass.

Requires: F7.

Hypotheses to resolve: none.

Epics:

- Check an agent on examples

### B5. Paul picks the company settings his agent needs

Demo: Paul describes the product documentation agent, linked to the "acme/doc-produit" repository. The assistant
offers him the token "GITHUB_TOKEN_DOC" the IT declared for the documentation repositories, saying it gives write
access to them; Paul agrees. The assistant turns the repository's name into the agent's variable "REPO_NAME", and never
asks Paul for a secret.

Requires: F9.

Hypotheses to resolve: none.

Epics:

- Choose the agent settings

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
the agent registry and answers when someone writes to it.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Publish an agent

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

### F9. Paul's agent uses the company's variables and secrets

Demo: the IT has declared the variable "STAGING_BASE_URL" and the secret "GITHUB_TOKEN_DOC", sent to "github.com";
Paul sees both in the factory, without the token's value. The factory refuses the product documentation agent's
definition that uses "JIRA_API_KEY", which the IT has not declared, or that sends the token to "rh-documents", and
accepts the one that uses "GITHUB_TOKEN_DOC" and its own variable "REPO_NAME". Paul reads them on the agent's page.
The IT withdraws "GITHUB_TOKEN_DOC": the factory no longer publishes the agent, and tells Paul why.

Requires: nothing.

Hypotheses to resolve: none.

Epics:

- Use the company settings

## Deployer

### D1. The deployer runs Paul's published agent

Demo: Paul publishes the HR support agent; the Docker deployer starts it and offers it in the chat, where it replies;
the agent registry runs no agent anymore. Paul publishes it again unchanged: the same agent keeps replying. A
definition that cannot start is not published, and Paul reads why.

Requires: F2.

Hypotheses to resolve: [H3](architecture/README.md#hypotheses-to-confirm).

Epics:

- Run the published agents

### D2. Paul's published agent uses the company's settings without holding a secret

Demo: the product documentation agent, published, reads "STAGING_BASE_URL" and reaches "github.com" with the token
"GITHUB_TOKEN_DOC"; Marie asks it to show its environment and does not get the token's value; it does not reach
"paste.example.com".

Requires: F9.

Hypotheses to resolve: none.

Epics:

- Give the settings to a published agent

## Journeys

### J1. Paul creates and publishes his agent, which Marie uses in the chat

Demo: in the chat, Paul describes the HR support agent to the assistant, declares it ready and has it
published; Marie finds it in the chat, writes to it and gets a reply.

Requires: B1, F2.

Hypotheses to resolve: none.

Epics:

- Create and publish an agent
