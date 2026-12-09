@ADR-2 @ADR-4
Feature: Name the agent
  Once Paul has said what he wants, the assistant proposes a readable name for the agent. The agent
  exists in the factory only once Paul agrees to its name.

  Background:
    Given Paul opens a conversation with the assistant

  Rule: The assistant starts the agent only under a name Paul agreed to

    Scenario: The assistant proposes a name and waits for Paul
      When Paul writes "I want an agent that answers employees about leave"
      Then the assistant proposes a name for the agent
      And the factory does not show the agent "support-rh"

    Scenario: Paul agrees to the proposed name
      Given the assistant has proposed the name "support-rh"
      When Paul agrees to the name
      Then the factory shows the agent "support-rh" in the state "In progress"

    Scenario: Paul chooses another name
      Given the assistant has proposed the name "support-rh"
      When Paul writes "Call it conges-rh"
      Then the factory shows the agent "conges-rh" in the state "In progress"
      And the factory does not show the agent "support-rh"

    Scenario: The name is already taken
      Given the agent "support-rh" is a draft
      And the assistant has proposed the name "support-rh"
      When Paul agrees to the name
      Then the assistant proposes another name for the agent
