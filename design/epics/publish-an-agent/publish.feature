@ADR-5 @ADR-17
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

  Rule: The published agent is offered in the chat

    Scenario: The published HR support agent is offered in the chat
      Given the HR support agent is ready
      When Paul asks the assistant to publish the agent
      Then the chat offers the agent "support-rh"

  Rule: Republishing replaces the published agent

    Scenario: Paul republishes the HR support agent
      Given the HR support agent is published
      When Paul asks the assistant to publish the agent
      Then the assistant tells Paul that the agent "support-rh" is published
      And the chat offers the agent "support-rh" only once

  Rule: A platform agent that the factory did not publish is never replaced

    Scenario: Paul tries to publish an agent under the assistant's name
      Given the agent "factory-builder-agent" is ready
      When Paul asks the assistant to publish the agent "factory-builder-agent"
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

  @ADR-27
  Rule: The factory names to the deployer the programs every agent may count on

    @todo
    Scenario: The deployer is told the programs of the HR support agent
      Given the HR support agent is ready
      When Paul asks the assistant to publish the agent
      Then the factory names the programs "bash", "curl", "gh", "git", "jq", "node", "npm" and "python3" to the deployer for the agent "support-rh"

    @todo
    Scenario: A deployer that lacks a program refuses the agent
      Given the HR support agent is ready
      And the deployer does not give the program "gh"
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published
