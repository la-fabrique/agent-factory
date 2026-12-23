@ADR-17
Feature: Use the tools once published
  The factory names the tools of the agent to the deployer, which gives the agent the access the IT entered for them.
  Neither Paul nor the factory handles a key.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team
    And the leave agent is ready and uses the tool "Leave balances"

  Rule: The factory gives the deployer the names of the agent's own tools only

    Scenario: The leave agent is published with the leave balances tool
      When Paul asks the assistant to publish the agent
      Then the factory names only the tool "Leave balances" to the deployer for the agent "conges"

  Rule: The factory never handles the access of a tool

    Scenario: The factory publishes the agent without the key
      When Paul asks the assistant to publish the agent
      Then nothing the factory writes or sends to the deployer holds the key of the tool "Leave balances"

  Rule: A published agent is deactivated when the IT withdraws one of its tools

    Scenario: The IT withdraws the leave balances tool used by the published leave agent
      Given the leave agent is published and uses the tool "Leave balances"
      When the IT withdraws the tool "Leave balances"
      Then the chat does not offer the agent "conges"
      And Paul sees why the agent is deactivated

    Scenario: The IT withdraws a tool the published leave agent does not use
      Given the leave agent is published and uses the tool "Leave balances"
      When the IT withdraws the tool "Payroll data"
      Then the chat offers the agent "conges"

  Rule: A deactivated agent goes back to draft

    Scenario: Paul builds the leave agent again after the IT withdraws the leave balances tool
      Given the leave agent is published and uses the tool "Leave balances"
      When the IT withdraws the tool "Leave balances"
      Then the agent "conges" is a draft
