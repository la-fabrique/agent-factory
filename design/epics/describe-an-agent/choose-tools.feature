@ADR-3
Feature: Choose the agent's tools
  The assistant offers Paul the MCP servers validated by the company that serve his need.
  A tool outside this list cannot enter the definition.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The assistant only offers validated MCP servers

    Scenario: The assistant offers the validated MCP server that serves the need
      Given Paul has agreed with the need of the HR support agent
      When the assistant offers tools to Paul
      Then the assistant offers the MCP server "rh-documents"

    Scenario: Paul asks for an MCP server that is not validated
      Given Paul has agreed with the need of the HR support agent
      When Paul asks to add the MCP server "google-drive"
      Then the assistant tells Paul that "google-drive" is not validated
      And the definition offered to Paul does not use "google-drive"
