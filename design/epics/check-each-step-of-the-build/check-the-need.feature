@ADR-2 @ADR-10
Feature: Check the need
  The assistant writes down the need it understood and gives Paul a link to read it in the factory.
  Paul fixes it in the chat; the assistant offers tools only once he agrees.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"
    And Paul has named the agent "support-rh" with the assistant

  Rule: The assistant writes the need it understood before offering tools

    Scenario: The assistant writes the need of the HR support agent
      When Paul answers all the assistant's questions
      Then the workspace of the agent "support-rh" holds the file "need.md"
      And the assistant asks Paul to check the need

  Rule: Paul reads the need in the factory from a link the assistant gives him

    @e2e
    Scenario: Paul opens the need from the chat
      Given Paul is signed in to the factory
      And the assistant has written the need of the agent "support-rh"
      When Paul opens the link the assistant gave him
      Then the factory shows the file "need.md"

  Rule: Paul's corrections go into the need

    Scenario: Paul adds a topic the assistant missed
      Given the assistant has written the need of the agent "support-rh"
      When Paul writes "It must also answer about RTT"
      Then the need of the agent "support-rh" mentions "RTT"
      And the assistant asks Paul to check the need

  Rule: The assistant goes further only once Paul agrees with the need

    Scenario: The assistant waits for Paul's agreement
      Given the assistant has written the need of the agent "support-rh"
      Then the assistant offers no tool to Paul yet
      And no definition is offered to Paul yet

    Scenario: Paul agrees with the need
      Given the assistant has written the need of the agent "support-rh"
      When Paul agrees with the need
      Then the assistant offers the MCP server "rh-documents"
