@ADR-2
Feature: Choose the agent to change
  Paul tells the assistant which agent he wants to change. The assistant takes it up under its own name, from
  the need it already holds, instead of starting a new agent.

  Background:
    Given the agent "support-rh" is published
    And Paul opens a conversation with the assistant

  Rule: The assistant changes an existing agent under its own name

    Scenario: Paul asks to change the HR support agent
      When Paul asks the assistant to change the agent "support-rh"
      Then the assistant proposes no name for the agent
      And the factory does not show the agent "support-rh-2"

    Scenario: Paul asks to change an agent the factory does not know
      When Paul asks the assistant to change the agent "conges-rh"
      Then the assistant tells Paul that the factory has no agent "conges-rh"
      And the factory does not show the agent "conges-rh"

  Rule: The assistant starts from the agent's current need

    Scenario: The assistant asks Paul to check the current need
      When Paul asks the assistant to change the agent "support-rh"
      Then the assistant asks Paul to check the need

    Scenario: Paul's change goes into the need
      Given Paul has asked the assistant to change the agent "support-rh"
      When Paul writes "It must also answer about RTT"
      Then the need of the agent "support-rh" mentions "RTT"
      And the assistant asks Paul to check the need
