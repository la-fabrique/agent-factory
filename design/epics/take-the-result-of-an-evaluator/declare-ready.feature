@ADR-5 @ADR-27
Feature: Declare ready an agent, with or without an evaluator
  Evaluating is optional: without an evaluator, Paul declares his agent ready and publishes it never evaluated. With
  one, an agent whose last result fails cannot be declared ready, even once a new definition makes it out of date.

  Rule: Without an evaluator, an agent is declared ready without an evaluation

    @todo @e2e
    Scenario: Paul declares ready the agent of a factory without an evaluator
      Given the company has installed no evaluator
      And the agent "support-rh" is a draft
      When Paul declares the agent "support-rh" ready in the factory
      Then the factory shows the agent "support-rh" in the state "Ready"

  Rule: An agent whose last result fails cannot be declared ready, even out of date

    @todo @e2e
    Scenario: Paul declares ready the agent whose last result fails
      Given the agent "support-rh" is a draft
      And the evaluator gave the result "4 of 5 examples pass" for the last definition of the agent "support-rh"
      When Paul declares the agent "support-rh" ready in the factory
      Then the agent "support-rh" is not ready
      And Paul sees why the agent is not ready

    @todo
    Scenario: Paul declares ready the agent whose last result passes
      Given the agent "support-rh" is a draft
      And the evaluator gave the result "5 of 5 examples pass" for the last definition of the agent "support-rh"
      When Paul declares the agent "support-rh" ready in the factory
      Then the factory shows the agent "support-rh" in the state "Ready"

    @todo
    Scenario: Paul declares ready the agent changed after a failing result
      Given the agent "support-rh" is a draft
      And the evaluator gave the result "4 of 5 examples pass" for the last definition of the agent "support-rh"
      And the assistant finishes a new definition of the HR support agent
      When Paul declares the agent "support-rh" ready in the factory
      Then the agent "support-rh" is not ready
