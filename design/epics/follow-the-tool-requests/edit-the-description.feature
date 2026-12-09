Feature: Edit the description of a requested tool
  Anyone makes a request more precise in the factory, so that the person building the tool knows what is expected.

  Rule: Anyone changes the description of a requested tool

    @e2e
    Scenario: Paul makes the payroll request more precise
      Given the tool "donnees-paie" is requested for the agent "support-rh"
      When Paul changes the description of the requested tool "donnees-paie" to "Leave balance by employee id"
      Then the description of the requested tool "donnees-paie" mentions "Leave balance by employee id"

    Scenario: A validated tool's description is no longer a request
      Given the requested tool "donnees-paie" is validated
      When Paul opens the requested tool "donnees-paie" in the factory
      Then the factory does not offer to change the description of "donnees-paie"
