@ADR-6
Feature: Use the tools once published
  The published agent reaches each of its tools with the access the IT entered for it, and receives nothing of the
  other tools. Neither Paul nor the factory handles a key.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team
    And the leave agent is ready and uses the tool "Leave balances"

  Rule: The published agent reaches each of its tools with the access the IT entered

    @todo
    Scenario: The published leave agent reaches the payroll software
      When Paul asks the assistant to publish the agent
      Then the agent "conges" reaches the payroll software with the key of the tool "Leave balances"

  Rule: The published agent receives only the access of its own tools

    @todo
    Scenario: The published leave agent does not receive the key of the payroll data tool
      When Paul asks the assistant to publish the agent
      Then the agent "conges" does not receive the key of the tool "Payroll data"

  Rule: The factory never handles the access of a tool

    @todo
    Scenario: The factory publishes the agent without the key
      When Paul asks the assistant to publish the agent
      Then nothing the factory writes holds the key of the tool "Leave balances"

  Rule: A published agent is deactivated when the IT withdraws one of its tools

    @todo
    Scenario: The IT withdraws the leave balances tool used by the published leave agent
      Given the leave agent is published and uses the tool "Leave balances"
      When the IT withdraws the tool "Leave balances"
      Then the chat does not offer the agent "conges"
      And Paul sees why the agent is deactivated

    @todo
    Scenario: The IT withdraws a tool the published leave agent does not use
      Given the leave agent is published and uses the tool "Leave balances"
      When the IT withdraws the tool "Payroll data"
      Then the chat offers the agent "conges"

  Rule: A deactivated agent goes back to draft

    @todo
    Scenario: Paul builds the leave agent again after the IT withdraws the leave balances tool
      Given the leave agent is published and uses the tool "Leave balances"
      When the IT withdraws the tool "Leave balances"
      Then the agent "conges" is a draft
