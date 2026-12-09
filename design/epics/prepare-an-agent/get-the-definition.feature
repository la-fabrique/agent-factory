@ADR-2 @ADR-4
Feature: Get the agent's definition
  At the end of the discussion, Paul gets the Docker Agent definition of his agent, checked before
  it is presented to him as valid.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  @ADR-3
  Rule: A definition that uses an MCP server that is not validated is refused

    Scenario: A definition that only uses validated MCP servers is accepted
      Given Paul has answered all the assistant's questions about the HR support agent
      When the assistant finishes a definition that uses the MCP server "rh-documents"
      Then the definition of the HR support agent is presented to Paul as valid

    Scenario: A definition that uses an MCP server that is not validated is refused
      Given Paul has answered all the assistant's questions about the HR support agent
      When the assistant finishes a definition that uses the MCP server "google-drive"
      Then the definition is not presented to Paul as valid
      And Paul sees why it is refused

  Rule: Only a definition accepted by Docker Agent is presented as valid

    Scenario: Paul gets a valid definition
      Given Paul has answered all the assistant's questions about the HR support agent
      When the assistant finishes the definition
      Then the definition of the HR support agent is presented to Paul as valid

    Scenario: A definition refused by Docker Agent is not presented as valid
      Given Paul has answered all the assistant's questions about the HR support agent
      When the assistant finishes a definition that Docker Agent refuses
      Then the definition is not presented to Paul as valid
      And Paul sees why it is refused
