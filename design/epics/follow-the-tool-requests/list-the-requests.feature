@ADR-10
Feature: List the tool requests
  Paul sees the tools that agents are waiting for, next to the validated MCP servers: what each tool must do, where
  it stands, and which agents need it.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The factory lists the requested tools, with their state and the agents that need them

    @e2e
    Scenario: Paul browses the requested tools
      Given the tool "donnees-paie" is requested for the agent "support-rh"
      And the tool "notes-frais-sap" is being built for the agent "notes-de-frais"
      When Paul browses the MCP servers in the factory
      Then the factory shows the MCP servers "rh-documents" and "calendrier-equipe"
      And the factory shows the requested tool "donnees-paie" in the state "Requested"
      And the factory shows the requested tool "notes-frais-sap" in the state "Being built"
      And the factory shows that the agent "support-rh" needs the requested tool "donnees-paie"

    Scenario: No tool is requested
      When Paul browses the MCP servers in the factory
      Then the factory shows no requested tool
