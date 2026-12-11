@ADR-6
Feature: Evaluate with the tools
  Paul evaluates the leave agent before publishing it. The agent reaches the real tools of the company, with the
  access the IT entered, so its answers on his examples are the ones employees will get.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: An agent under evaluation reaches its tools with the access the IT entered

    @todo
    Scenario: The leave agent under evaluation reaches the payroll software
      Given the leave agent is a draft and uses the tool "Leave balances"
      When the assistant evaluates the agent "conges"
      Then the agent "conges" reaches the payroll software with the key of the tool "Leave balances"
