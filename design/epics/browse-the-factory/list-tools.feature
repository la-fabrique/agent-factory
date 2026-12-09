@ADR-3 @ADR-10
Feature: List the MCP servers
  Paul sees the MCP servers validated by the company: those the assistant can offer for his agents.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The factory lists the validated MCP servers

    @e2e
    Scenario: Paul browses the validated MCP servers
      When Paul browses the MCP servers in the factory
      Then the factory shows the MCP servers "rh-documents" and "calendrier-equipe"

    Scenario: The agent registry does not respond
      Given the agent registry does not respond
      When Paul browses the MCP servers in the factory
      Then Paul sees that the list of MCP servers is unavailable
