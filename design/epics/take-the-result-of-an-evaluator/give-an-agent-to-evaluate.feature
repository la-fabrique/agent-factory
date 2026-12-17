@ADR-27
Feature: Give an evaluator the agent to evaluate
  An evaluator asks the factory for the agent to evaluate: it gets the agent as it would be published, or why it may
  not be evaluated. The factory alone checks the company rules.

  Rule: The factory gives an evaluator the agent to evaluate, or why it may not be evaluated

    @todo
    Scenario: The evaluator gets the HR support agent to evaluate
      Given the agent "support-rh" is a draft
      When the evaluator asks the factory for the agent "support-rh" to evaluate
      Then the evaluator gets the last definition of the agent "support-rh" and its identity

    @todo
    Scenario: The evaluator gets no agent without a definition
      Given the assistant has started the agent "support-rh"
      When the evaluator asks the factory for the agent "support-rh" to evaluate
      Then the evaluator is told that the agent "support-rh" has no definition to evaluate

    @todo
    Scenario: The evaluator gets no agent whose company tool the IT withdrew
      Given the agent "conges" is a draft that uses the tool "Leave balances"
      And the IT has withdrawn the tool "Leave balances" from the HR team
      When the evaluator asks the factory for the agent "conges" to evaluate
      Then the evaluator is told why the agent "conges" may not be evaluated

    @todo
    Scenario: The evaluator gets no deleted agent
      Given the assistant has started the agent "support-rh"
      And Paul has deleted the agent "support-rh" in the factory
      When the evaluator asks the factory for the agent "support-rh" to evaluate
      Then the evaluator is told that the factory no longer knows the agent "support-rh"
