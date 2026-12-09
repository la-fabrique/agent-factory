@ADR-5
Feature: Start the agent
  As soon as Paul and the assistant agree on a name, the agent exists in the factory, "In progress",
  before any definition. Its name is readable and no other agent has it.

  Rule: An agent exists from the moment the assistant starts it, in the state "In progress"

    Scenario: The assistant starts the HR support agent
      When the assistant starts the agent "support-rh"
      And Paul browses the agents in the factory
      Then the factory shows the agent "support-rh" in the state "In progress"

    Scenario: A checked definition makes the agent a draft
      Given the validated MCP servers are "rh-documents" and "calendrier-equipe"
      And the assistant has started the agent "support-rh"
      When the assistant finishes the definition
      Then the agent "support-rh" is a draft

    Scenario: A refused definition leaves the agent in progress
      Given the assistant has started the agent "support-rh"
      When the assistant finishes a definition that Docker Agent refuses
      And Paul browses the agents in the factory
      Then the factory shows the agent "support-rh" in the state "In progress"

  Rule: The agent's name is made readable and unique by the factory

    Scenario: A name written in plain words becomes readable
      When the assistant starts the agent "Congés RH"
      And Paul browses the agents in the factory
      Then the factory shows the agent "conges-rh" in the state "In progress"

    Scenario: A name already taken is refused, with another name suggested
      Given the agent "support-rh" is a draft
      When the assistant starts the agent "support-rh"
      Then the assistant is told that the name "support-rh" is taken
      And the assistant is offered the name "support-rh-2"
