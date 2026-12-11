@ADR-10
Feature: Browse the tools of the team
  Paul sees in the factory the tools the IT prepared for his team: those his agents may use. He reads what each one
  does and which agents use it, never the access it needs.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: The factory shows a creator the tools of his team only

    @todo @e2e
    Scenario: Paul browses the tools of the HR team
      When Paul browses the tools in the factory
      Then the factory shows the tool "Leave balances"
      And the factory does not show the tool "Payroll data"

    @todo
    Scenario: Julie, of the sales team, has no tool
      Given Julie is in the "sales" team
      When Julie browses the tools in the factory
      Then Julie sees that her team has no tool

  Rule: The factory never shows the access of a tool

    @todo
    Scenario: Paul opens the leave balances tool
      When Paul opens the tool "Leave balances" in the factory
      Then Paul reads what the tool "Leave balances" does
      And nothing the factory shows holds the access of the tool "Leave balances"

  Rule: The factory shows which agents use a tool

    @todo
    Scenario: Paul sees that the leave agent uses the leave balances tool
      Given the leave agent is ready and uses the tool "Leave balances"
      When Paul opens the tool "Leave balances" in the factory
      Then the factory shows that the agent "conges" uses the tool "Leave balances"
