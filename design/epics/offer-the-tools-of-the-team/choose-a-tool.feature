@ADR-2
Feature: Choose a tool
  While Paul describes his agent, the assistant offers him the tools of his team that serve the need, and uses them
  only once he agrees. Paul never gives a key or an address.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: The assistant offers the tools of the creator's team that serve the need

    @todo
    Scenario: The assistant offers the leave balances tool
      When Paul asks the assistant for an agent that answers employees about their leave
      Then the assistant offers the tool "Leave balances" and tells Paul what it does

  Rule: The assistant never offers a tool of another team

    @todo
    Scenario: The assistant does not offer the payroll data tool
      When Paul asks the assistant for an agent that answers employees about their leave
      Then the assistant does not offer the tool "Payroll data"

  Rule: A tool is used only once Paul agrees

    @todo
    Scenario: Paul agrees with the leave balances tool
      Given the assistant has offered the tool "Leave balances" for the leave agent
      When Paul agrees with the tool "Leave balances"
      Then the definition of the leave agent uses the tool "Leave balances"

    @todo
    Scenario: Paul declines the leave balances tool
      Given the assistant has offered the tool "Leave balances" for the leave agent
      When Paul declines the tool "Leave balances"
      Then the definition of the leave agent uses no tool

  Rule: The assistant never asks Paul for a key or an address

    @todo
    Scenario: The assistant builds the leave agent without asking for a key
      Given the assistant has offered the tool "Leave balances" for the leave agent
      When Paul agrees with the tool "Leave balances"
      Then the assistant has asked Paul for no key and no address
