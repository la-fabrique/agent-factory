@ADR-3
Feature: Change the state of a requested tool
  Anyone says where a request stands: being built by someone, or refused. Only the company validates the tool, in
  its own list of validated MCP servers.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: Anyone marks a requested tool as being built or refused

    @e2e
    Scenario: Someone starts building the payroll tool
      Given the tool "donnees-paie" is requested for the agent "support-rh"
      When someone marks the requested tool "donnees-paie" as being built in the factory
      Then the factory shows the requested tool "donnees-paie" in the state "Being built"

    Scenario: The payroll tool is refused
      Given the tool "donnees-paie" is being built for the agent "support-rh"
      When someone marks the requested tool "donnees-paie" as refused in the factory
      Then the factory shows the requested tool "donnees-paie" in the state "Refused"

  Rule: A requested tool becomes validated only when the company validates it

    Scenario: The company validates the payroll tool
      Given the tool "donnees-paie" is being built for the agent "support-rh"
      When the company validates the MCP server "donnees-paie"
      Then the factory shows the requested tool "donnees-paie" in the state "Validated"

    Scenario: The factory does not validate a tool by hand
      Given the tool "donnees-paie" is being built for the agent "support-rh"
      When Paul opens the requested tool "donnees-paie" in the factory
      Then the factory does not offer to mark "donnees-paie" as validated

  Rule: Anyone requests a refused tool again

    Scenario: Someone requests the refused payroll tool again
      Given the tool "donnees-paie" is refused for the agent "support-rh"
      When someone requests the refused tool "donnees-paie" again in the factory
      Then the factory shows the requested tool "donnees-paie" in the state "Requested"

    Scenario: A tool that is not refused is not requested again
      Given the tool "donnees-paie" is being built for the agent "support-rh"
      When Paul opens the requested tool "donnees-paie" in the factory
      Then the factory does not offer to request "donnees-paie" again
