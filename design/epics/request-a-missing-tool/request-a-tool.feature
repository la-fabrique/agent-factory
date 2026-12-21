@ADR-2
Feature: Request a tool
  When no validated MCP server does what his agent needs, Paul writes a tool request with the assistant. The
  factory receives it, with what the tool must do and the agent waiting for it.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The assistant offers a tool request when no validated MCP server serves the need

    Scenario: Paul needs payroll data, which no validated MCP server provides
      Given Paul has agreed with the need of the HR support agent
      When Paul writes "It must also give each employee their leave balance from the payroll"
      Then the assistant offers Paul to request a tool that gives the leave balance from the payroll

    Scenario: A validated MCP server serves the need
      Given Paul has agreed with the need of the HR support agent
      When the assistant offers tools to Paul
      Then the assistant offers the MCP server "rh-documents"
      And the assistant does not offer Paul to request a tool

  Rule: The request is sent to the factory only once Paul agrees

    Scenario: Paul agrees to the tool request
      Given the assistant has offered Paul to request the tool "donnees-paie"
      When Paul agrees to the tool request
      Then the factory shows the requested tool "donnees-paie" in the state "Requested"

    Scenario: Paul declines the tool request
      Given the assistant has offered Paul to request the tool "donnees-paie"
      When Paul declines the tool request
      Then the factory does not show the requested tool "donnees-paie"

  Rule: The request says what the tool must do and which agent needs it

    Scenario: The request carries the expected behaviour and the waiting agent
      Given the assistant has offered Paul to request the tool "donnees-paie"
      When Paul agrees to the tool request
      Then the description of the requested tool "donnees-paie" mentions "leave balance"
      And the factory shows that the agent "support-rh" needs the requested tool "donnees-paie"

  Rule: A tool already requested is not requested twice

    Scenario: Another agent needs a tool that is already requested
      Given the tool "donnees-paie" is requested for the agent "conges-paie"
      And Paul has agreed with the need of the HR support agent
      When Paul writes "It must also give each employee their leave balance from the payroll"
      Then the assistant tells Paul that the tool "donnees-paie" is already requested
      When Paul agrees to the tool request
      Then the factory shows that the agents "conges-paie" and "support-rh" need the requested tool "donnees-paie"

  Rule: A request never reveals a tool the creator's team does not have

    @ADR-15
    Scenario: Julie requests a tool under the name of a tool her team does not have
      Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
      And Julie is in the "sales" team
      When the assistant requests the tool "leave-balances" for Julie's agent "soldes"
      Then the assistant is told that the name "leave-balances" is taken
      And the assistant is not told that the tool "leave-balances" exists
      And the factory does not show the requested tool "leave-balances"

    @ADR-15
    Scenario: Paul requests a tool his team already has
      Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
      And Paul is in the "human-resources" team
      When the assistant requests the tool "leave-balances" for Paul's agent "conges"
      Then the assistant is told that the tool "leave-balances" is already validated
      And the factory does not show the requested tool "leave-balances"
