@ADR-10
Feature: Read the tools of an agent
  Paul reads on his agent's page the tools it uses, by their name.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: The factory shows the tools an agent uses

    @todo @e2e
    Scenario: Paul reads the tools of the leave agent
      Given the leave agent is ready and uses the tool "Leave balances"
      When Paul opens the agent "conges" in the factory
      Then the factory shows that the agent "conges" uses the tool "Leave balances"

    @todo
    Scenario: An agent that uses no tool
      Given the leave agent is ready and uses no tool
      When Paul opens the agent "conges" in the factory
      Then Paul sees that the agent "conges" uses no tool
