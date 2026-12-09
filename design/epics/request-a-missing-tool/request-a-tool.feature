@ADR-2
Feature: Request a tool
  When no validated MCP server does what his agent needs, Paul writes a tool request with the assistant. The
  factory receives it, with what the tool must do and the agent waiting for it.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The assistant offers a tool request when no validated MCP server serves the need

    @todo
    Scenario: Paul needs payroll data, which no validated MCP server provides
      Given Paul has agreed with the need of the HR support agent
      When Paul writes "It must also give each employee their leave balance from the payroll"
      Then the assistant offers Paul to request a tool that gives the leave balance from the payroll

    @todo
    Scenario: A validated MCP server serves the need
      Given Paul has agreed with the need of the HR support agent
      When the assistant offers tools to Paul
      Then the assistant offers the MCP server "rh-documents"
      And the assistant does not offer Paul to request a tool

  Rule: The request is sent to the factory only once Paul agrees

    @todo
    Scenario: Paul agrees to the tool request
      Given the assistant has offered Paul to request the tool "donnees-paie"
      When Paul agrees to the tool request
      Then the factory shows the requested tool "donnees-paie" in the state "Requested"

    @todo
    Scenario: Paul declines the tool request
      Given the assistant has offered Paul to request the tool "donnees-paie"
      When Paul declines the tool request
      Then the factory does not show the requested tool "donnees-paie"

  Rule: The request says what the tool must do and which agent needs it

    @todo
    Scenario: The request carries the expected behaviour and the waiting agent
      Given the assistant has offered Paul to request the tool "donnees-paie"
      When Paul agrees to the tool request
      Then the description of the requested tool "donnees-paie" mentions "leave balance"
      And the factory shows that the agent "support-rh" needs the requested tool "donnees-paie"

  Rule: A tool already requested is not requested twice

    @todo
    Scenario: Another agent needs a tool that is already requested
      Given the tool "donnees-paie" is requested for the agent "conges-paie"
      And Paul has agreed with the need of the HR support agent
      When Paul writes "It must also give each employee their leave balance from the payroll"
      Then the assistant tells Paul that the tool "donnees-paie" is already requested
      And the factory shows that the agents "conges-paie" and "support-rh" need the requested tool "donnees-paie"
