@ADR-5 @ADR-6
Feature: Publish the agent
  Paul asks the assistant to publish the agent he has declared ready. The agent then runs
  on the platform and is offered in the chat.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: Only an accepted definition can be published

    Scenario: Paul publishes the HR support agent
      Given the HR support agent is ready
      When Paul asks the assistant to publish the agent
      Then the assistant tells Paul that the agent "support-rh" is published

    Scenario: Paul asks to publish an agent without an accepted definition
      Given no definition of the agent "agent-inconnu" has been accepted
      When Paul asks the assistant to publish the agent "agent-inconnu"
      Then the agent is not published
      And Paul sees why the agent is not published
      And the chat does not offer the agent "agent-inconnu"

  @ADR-8
  Rule: The published agent is offered in the chat and replies there

    Scenario: The published HR support agent is offered in the chat
      Given the HR support agent is ready
      When Paul asks the assistant to publish the agent
      Then the chat offers the agent "support-rh"

    Scenario: The published HR support agent replies in the chat
      Given the HR support agent is published
      When someone writes "How many days of leave do I have left?" to the agent "support-rh"
      Then the agent "support-rh" replies to them

  Rule: Republishing replaces the published agent

    Scenario: Paul republishes the HR support agent
      Given the HR support agent is published
      When Paul asks the assistant to publish the agent
      Then the assistant tells Paul that the agent "support-rh" is published
      And the chat offers the agent "support-rh" only once

  Rule: A platform agent that the factory did not publish is never replaced

    Scenario: Paul tries to publish an agent under the assistant's name
      Given the agent "builder-assistant" is ready
      When Paul asks the assistant to publish the agent "builder-assistant"
      Then the agent is not published
      And Paul sees why the agent is not published
      And the assistant still replies in the chat

  Rule: A publication that fails leaves nothing behind

    Scenario: The agent registry does not respond
      Given the HR support agent is ready
      And the agent registry does not respond
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published
      And no agent "support-rh" runs on the platform

  @ADR-4 @ADR-7
  Rule: A published agent only reads its own definition

    Scenario: The HR support agent does not read another agent's definition
      Given the HR support agent is published
      And the agent "conges-paie" is published
      Then the agent "support-rh" only sees its own definition
