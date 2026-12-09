@ADR-4 @ADR-5
Feature: Save the draft
  Each valid definition the assistant finishes is kept: Paul finds his agent as a draft,
  even if he has not declared it ready yet.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: Each valid definition is saved as a draft

    Scenario: The assistant finishes the definition of the HR support agent
      Given Paul has answered all the assistant's questions about the HR support agent
      When the assistant finishes the definition
      Then the agent "support-rh" is a draft

    Scenario: A refused definition is not saved
      Given Paul has answered all the assistant's questions about the HR support agent
      When the assistant finishes a definition that Docker Agent refuses
      Then the agent "support-rh" is not a draft

  Rule: A new draft replaces the ready agent

    Scenario: Paul has the already ready HR support agent changed
      Given the HR support agent is ready
      When the assistant finishes a new definition of the HR support agent
      Then the agent "support-rh" is a draft
