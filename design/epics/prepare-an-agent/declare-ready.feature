@ADR-5
Feature: Declare the agent ready
  Paul decides that his agent can be published, by telling the assistant or from the factory.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: Paul declares the agent ready, in the chat or in the factory

    Scenario: Paul declares the HR support agent ready in the chat
      Given the HR support agent is a draft
      When Paul tells the assistant that the agent is ready
      Then the agent "support-rh" is ready

    @e2e
    Scenario: Paul declares the HR support agent ready in the factory
      Given the HR support agent is a draft
      When Paul declares the agent "support-rh" ready in the factory
      Then the agent "support-rh" is ready

    Scenario: Paul declares ready an agent without a draft
      When Paul tells the assistant that the agent "agent-inconnu" is ready
      Then the agent "agent-inconnu" is not ready
      And Paul sees why the agent is not ready

  Rule: Only a ready agent can be published

    Scenario: Paul publishes the ready HR support agent
      Given the HR support agent is ready
      When Paul asks the assistant to publish the agent
      Then the assistant tells Paul that the agent "support-rh" is published

    Scenario: Paul asks to publish the HR support agent while still a draft
      Given the HR support agent is a draft
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published
      And the chat does not offer the agent "support-rh"
