@ADR-4
Feature: Check the tools of a definition
  A definition uses the tools of its creator's team, as the IT prepared them. Otherwise the definition is refused,
  and Paul sees why.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: A definition that uses a tool of another team is refused

    @todo
    Scenario: A definition that uses a tool of the HR team is accepted
      Given Paul has answered all the assistant's questions about the leave agent
      When the assistant finishes a definition that uses the tool "Leave balances"
      Then the definition of the leave agent is presented to Paul as valid

    @todo
    Scenario: A definition that uses the payroll data tool is refused
      Given Paul has answered all the assistant's questions about the leave agent
      When the assistant finishes a definition that uses the tool "Payroll data"
      Then the definition is not presented to Paul as valid
      And Paul sees that his team may not use the tool "Payroll data"

  Rule: A definition that uses a tool the IT has not prepared is refused

    @todo
    Scenario: A definition reaches the payroll software on its own
      Given Paul has answered all the assistant's questions about the leave agent
      When the assistant finishes a definition that reaches the payroll software without a tool
      Then the definition is not presented to Paul as valid
      And Paul sees that the IT has not prepared this tool

  Rule: A definition never holds a key

    @todo
    Scenario: The assistant writes a key in the definition
      Given Paul has answered all the assistant's questions about the leave agent
      When the assistant finishes a definition that uses the tool "Leave balances" with a key of its own
      Then the definition is not presented to Paul as valid
      And Paul sees that a key only comes from the IT
