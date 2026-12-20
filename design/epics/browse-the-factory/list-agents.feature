@ADR-5 @ADR-9
Feature: List the agents
  Paul sees all the agents: those he prepares with the assistant and those published on the
  platform, each with its state. A published agent opens in the chat.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The factory lists all the agents, with their state

    @e2e
    Scenario: Paul sees his agents in each state
      Given the agent "conges-paie" is a draft
      And the agent "notes-de-frais" is ready
      And the HR support agent is published
      When Paul browses the agents in the factory
      Then the factory shows the agent "conges-paie" in the state "Draft"
      And the factory shows the agent "notes-de-frais" in the state "Ready"
      And the factory shows the agent "support-rh" in the state "Published"

    Scenario: An agent the factory did not publish is listed
      When Paul browses the agents in the factory
      Then the factory shows the agent "factory-builder-agent" in the state "Published"

  Rule: A published agent shows its new version, draft or ready

    @e2e
    Scenario: Paul sees the new version of the HR support agent
      Given the HR support agent is published
      And the published agent "support-rh" has a new version that is a draft
      When Paul browses the agents in the factory
      Then the factory shows the agent "support-rh" in the state "Published"
      And the factory shows that the agent "support-rh" has a new version "Draft"

    Scenario: Paul declares the new version ready
      Given the HR support agent is published
      And the published agent "support-rh" has a new version that is a draft
      When Paul declares the agent "support-rh" ready in the factory
      Then the factory shows the agent "support-rh" in the state "Published"
      And the factory shows that the agent "support-rh" has a new version "Ready"

    Scenario: A published agent without a new version shows no mark
      Given the HR support agent is published
      When Paul browses the agents in the factory
      Then the factory shows that the agent "support-rh" has no new version

  Rule: A published agent opens in the chat

    @e2e
    Scenario: Paul opens the HR support agent from the factory
      Given the HR support agent is published
      When Paul opens the agent "support-rh" from the factory
      Then the chat opens a new conversation with the agent "support-rh"
