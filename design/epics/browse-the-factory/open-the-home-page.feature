@ADR-5 @ADR-10
Feature: Open the home page
  Paul opens the factory and sees, in this order, what he has to do, his agents along the journey from
  "In progress" to "Published", and the tools apart from the agents.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The home page shows first what Paul has to do

    @e2e
    Scenario: Paul is asked to change an agent blocked by a refused tool
      Given the agent "conges-rh" is a draft
      And the tool "paie" is refused for the agent "conges-rh"
      When Paul opens the home page of the factory
      Then the home page asks Paul to change the agent "conges-rh", blocked by the refused tool "paie"

    Scenario: Paul sees that an agent waits for a requested tool
      Given the agent "horaires" is a draft
      And the tool "badgeuse" is requested for the agent "horaires"
      When Paul opens the home page of the factory
      Then the home page tells Paul that the agent "horaires" waits for the tool "badgeuse"

    Scenario: Paul is asked to check a draft agent on its examples
      Given the agent "conges-paie" is a draft
      When Paul opens the home page of the factory
      Then the home page asks Paul to check the agent "conges-paie" on its examples

    Scenario: A published agent asks nothing of Paul
      Given the HR support agent is published
      When Paul opens the home page of the factory
      Then the home page asks nothing about the agent "support-rh"

  Rule: The home page chains the agent states, each leading to its agents

    @e2e
    Scenario: Paul opens the ready agents from the home page
      Given the agent "conges-paie" is a draft
      And the agent "notes-de-frais" is ready
      When Paul opens the agents in the state "Ready" from the home page
      Then the factory shows the agent "notes-de-frais" among them
      And the factory does not show the agent "conges-paie" among them

  Rule: The home page counts the tools apart from the agents

    @e2e
    Scenario: Paul sees the validated tools apart from the requested ones
      Given the tool "badgeuse" is requested for the agent "horaires"
      When Paul opens the home page of the factory
      Then the home page counts 2 validated tools
      And the home page counts the tool "badgeuse" among the requested tools

    Scenario: A refused tool is not counted among the requested tools
      Given the tool "paie" is refused for the agent "conges-rh"
      When Paul opens the home page of the factory
      Then the home page does not count the tool "paie" among the requested tools
