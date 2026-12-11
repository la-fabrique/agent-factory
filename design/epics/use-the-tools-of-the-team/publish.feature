@ADR-19
Feature: Publish with the tools of the team
  Paul publishes an agent that uses tools. The factory checks again that his team still has each one and that the IT
  entered its access: otherwise the agent is not published, and Paul sees why.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team
    And the leave agent is ready and uses the tool "Leave balances"

  Rule: A tool the creator's team no longer has blocks the publication

    @todo
    Scenario: The IT withdraws the leave balances tool before the publication
      Given the IT withdraws the tool "Leave balances"
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published

    @todo
    Scenario: The IT keeps the leave balances tool for the payroll managers
      Given the IT keeps the tool "Leave balances" for the "payroll-managers" team
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published

  Rule: A tool whose access the IT has not entered blocks the publication

    @todo
    Scenario: The key of the leave balances tool is missing
      Given the IT has not entered the access of the tool "Leave balances"
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees that the access of the tool "Leave balances" is missing
