@ADR-5
Feature: Declare ready an agent waiting for a tool
  An agent that is missing a tool cannot be declared ready: Paul sees which tool it is waiting for.

  Rule: An agent waiting for a tool cannot be declared ready

    @e2e
    Scenario: Paul declares ready the agent waiting for the payroll tool
      Given the agent "support-rh" is a draft
      And the tool "donnees-paie" is requested for the agent "support-rh"
      When Paul declares the agent "support-rh" ready in the factory
      Then the agent "support-rh" is not ready
      And Paul sees why the agent is not ready

    Scenario: Paul declares ready the agent once the payroll tool is validated
      Given the agent "support-rh" is a draft
      And the requested tool "donnees-paie" is validated
      When Paul declares the agent "support-rh" ready in the factory
      Then the factory shows the agent "support-rh" in the state "Ready"
