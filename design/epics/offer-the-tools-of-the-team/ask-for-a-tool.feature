@ADR-2
Feature: Ask for a tool of another team
  A creator asks for something only a tool of another team gives. The assistant does not offer that tool: it tells
  him his team does not have it, and proposes to request it.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team

  Rule: The assistant proposes to request a tool the team does not have

    @todo
    Scenario: Julie, of the sales team, asks for the leave balances
      Given Julie is in the "sales" team
      When Julie asks the assistant for an agent that reads the leave balances
      Then the assistant does not offer the tool "Leave balances"
      And the assistant proposes to Julie to request the tool

    @todo
    Scenario: Paul asks for the payroll data
      Given Paul is in the "human-resources" team
      When Paul asks the assistant for an agent that also reads the payroll data
      Then the assistant does not offer the tool "Payroll data"
      And the assistant proposes to Paul to request the tool

  Rule: The assistant never tells which team has a tool

    @todo
    Scenario: Julie does not learn that the HR team has the leave balances tool
      Given Julie is in the "sales" team
      When Julie asks the assistant for an agent that reads the leave balances
      Then the assistant tells Julie only that her team has no such tool
