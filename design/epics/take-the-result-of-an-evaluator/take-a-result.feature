@ADR-27
Feature: Take the result of an evaluation
  The evaluator gives the factory how many of Paul's examples pass on the definition it evaluated; the factory shows
  it next to the agent, and tells when a new definition makes it out of date.

  Rule: The factory shows the last result an evaluator gave next to the agent

    @e2e
    Scenario: Paul sees the result of the evaluator next to the agent's state
      Given the agent "support-rh" is a draft
      And the evaluator gave the result "4 of 5 examples pass" for the last definition of the agent "support-rh"
      When Paul browses the agents in the factory
      Then the factory shows the agent "support-rh" in the state "Draft"
      And the factory shows that 4 of the 5 examples of the agent "support-rh" pass

    Scenario: The factory keeps only the last result
      Given the agent "support-rh" is a draft
      And the evaluator gave the result "4 of 5 examples pass" for the last definition of the agent "support-rh"
      When the evaluator gives the result "5 of 5 examples pass" for the last definition of the agent "support-rh"
      Then the factory shows that 5 of the 5 examples of the agent "support-rh" pass

  Rule: A new definition makes the result out of date

    Scenario: The assistant changes the HR support agent after its evaluation
      Given the agent "support-rh" is a draft
      And the evaluator gave the result "5 of 5 examples pass" for the last definition of the agent "support-rh"
      When the assistant finishes a new definition of the HR support agent
      Then the factory shows that the evaluation of the agent "support-rh" is out of date

  @ADR-28
  Rule: Without an evaluator, the factory refuses a result

    Scenario: A factory without an evaluator refuses the result of the HR support agent
      Given the company has installed no evaluator
      And the agent "support-rh" is a draft
      When the evaluator gives the result "5 of 5 examples pass" for the last definition of the agent "support-rh"
      Then the factory refuses the result

  @ADR-28
  Rule: Without an evaluator, the factory shows nothing of the evaluation

    @e2e
    Scenario: Paul opens the HR support agent in a factory without an evaluator
      Given the company has installed no evaluator
      And the agent "support-rh" is a draft
      When Paul opens the workspace of the agent "support-rh" in the factory
      Then the factory does not offer the evaluation of the agent "support-rh"

    Scenario: Without an evaluator, Paul is not asked to check a draft agent on its examples
      Given the company has installed no evaluator
      And the agent "conges-paie" is a draft
      When Paul opens the home page of the factory
      Then the home page asks nothing about the agent "conges-paie"
