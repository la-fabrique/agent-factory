Feature: Choose who uses the agent
  When Paul publishes the HR support agent, he chooses with the assistant who can use it among the groups the factory
  knows: "human-resources", "it" and "executive-committee". The agent registry then offers it only to their members.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"
    And the HR support agent is ready

  Rule: Paul chooses among the groups the factory knows

    Scenario: The assistant offers the groups the factory knows
      When Paul asks the assistant who can use the agent
      Then the assistant offers the groups "human-resources", "it" and "executive-committee"

    Scenario: Paul asks for a group the factory does not know
      When Paul asks the assistant to publish the agent for the "finance" group
      Then the agent is not published
      And Paul sees why the agent is not published

  Rule: An agent published for groups is declared for them

    Scenario: Paul publishes the HR support agent for human resources
      When Paul asks the assistant to publish the agent for the "human-resources" group
      Then the assistant tells Paul that the agent "support-rh" is published
      And the agent "support-rh" is declared for the groups "human-resources"

    Scenario: Paul publishes the HR support agent for two groups
      When Paul asks the assistant to publish the agent for the "human-resources" and "it" groups
      Then the agent "support-rh" is declared for the groups "human-resources,it"

  Rule: An agent published for no group is declared for everyone

    Scenario: Paul publishes the HR support agent for everyone
      When Paul asks the assistant to publish the agent for everyone
      Then the agent "support-rh" is declared for everyone

  Rule: Republishing replaces the groups

    Scenario: Paul opens the HR support agent to IT instead of human resources
      Given the HR support agent is published for the "human-resources" group
      When Paul asks the assistant to publish the agent for the "it" group
      Then the agent "support-rh" is declared for the groups "it"
