@ADR-5 @ADR-10
Feature: Wait for a requested tool
  Paul's agent keeps its state and shows the tool it is waiting for. If that tool is refused, Paul sees that his agent
  is blocked.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: An agent that needs a requested tool is waiting for a tool

    @e2e
    Scenario: The HR support agent waits for the payroll tool
      Given the agent "support-rh" is a draft
      And the tool "donnees-paie" is requested for the agent "support-rh"
      When Paul browses the agents in the factory
      Then the factory shows the agent "support-rh" in the state "Draft"
      And the factory shows that the agent "support-rh" waits for the tool "donnees-paie"

    Scenario: An agent that needs no requested tool does not wait
      Given the agent "support-rh" is a draft
      And the tool "donnees-paie" is requested for the agent "conges-paie"
      When Paul browses the agents in the factory
      Then the factory shows that the agent "support-rh" waits for no tool

  Rule: A tool request puts a ready agent back to draft

    Scenario: Paul requests a tool for the ready HR support agent
      Given the agent "support-rh" is ready
      When the tool "donnees-paie" is requested for the agent "support-rh"
      Then the agent "support-rh" is not ready
      And the factory shows that the agent "support-rh" waits for the tool "donnees-paie"

  Rule: An agent whose requested tool is refused is blocked

    @e2e
    Scenario: The payroll tool is refused
      Given the agent "support-rh" is a draft
      And the tool "donnees-paie" is requested for the agent "support-rh"
      When someone marks the requested tool "donnees-paie" as refused in the factory
      And Paul browses the agents in the factory
      Then the factory shows the agent "support-rh" in the state "Draft"
      And the factory shows that the agent "support-rh" is blocked by the refused tool "donnees-paie"

    Scenario: The refused payroll tool is requested again
      Given the agent "support-rh" is a draft
      And the tool "donnees-paie" is refused for the agent "support-rh"
      When someone requests the refused tool "donnees-paie" again in the factory
      And Paul browses the agents in the factory
      Then the factory shows that the agent "support-rh" waits for the tool "donnees-paie"
      And the factory shows that the agent "support-rh" is not blocked

  Rule: An agent stops waiting once the tools it needs are validated

    Scenario: The payroll tool is validated
      Given the agent "support-rh" is a draft
      And the tool "donnees-paie" is requested for the agent "support-rh"
      When the company validates the MCP server "donnees-paie"
      And Paul browses the agents in the factory
      Then the factory shows that the agent "support-rh" waits for no tool
