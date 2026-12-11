@ADR-19
Feature: Replace the access of a tool
  The IT replaces the key of a tool, for instance when it expires. The agents that use the tool get the new key
  without Paul changing anything.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: A new access reaches the agent at its next publication at the latest

    @todo
    Scenario: The IT replaces the key of the leave balances tool
      Given the leave agent is published and uses the tool "Leave balances"
      And the IT replaces the key of the tool "Leave balances"
      When Paul asks the assistant to publish the agent
      Then the agent "conges" reaches the payroll software with the new key of the tool "Leave balances"
