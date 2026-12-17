@ADR-27
Feature: Browse the evaluations of an agent
  In the evaluator, Paul lists the evaluations of his agent, opens one to read each example's result, and follows one
  example across the evaluations.

  Rule: Paul sees the evaluations of his agent, the latest first, with how many examples pass

    @todo @e2e
    Scenario: Paul sees the three evaluations of the HR support agent
      Given the agent "support-rh" was evaluated three times, with 0, then 2, then 3 of its 3 examples passing
      When Paul opens the agent "support-rh" in the evaluator
      Then the evaluator shows 3 evaluations of the agent "support-rh", the latest with 3 of 3 examples passing

  Rule: An evaluation shows each example, whether it passes, and why it fails

    @todo @e2e
    Scenario: Paul reads why the RTT example fails
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And the agent "support-rh" answers "You get 25 days of leave and no RTT days"
      And the assistant evaluates the agent "support-rh"
      When Paul opens the last evaluation of the agent "support-rh" in the evaluator
      Then the evaluator shows that the example "How many days of leave do I get?" passes
      And the evaluator shows that the example "How many RTT days do I get?" fails
      And Paul sees why the example "How many RTT days do I get?" fails

  Rule: An example shows its result in each evaluation

    @todo
    Scenario: Paul follows the RTT example across the evaluations
      Given the agent "support-rh" was evaluated three times, with 0, then 2, then 3 of its 3 examples passing
      When Paul opens the example "How many RTT days do I get?" of the agent "support-rh" in the evaluator
      Then the evaluator shows the result of the example in each of the 3 evaluations

  Rule: Paul sees only the evaluations of the agents of his teams

    @todo
    Scenario: Julie does not see the evaluations of the HR support agent
      Given the agent "support-rh" of the HR team was evaluated
      When Julie, of the sales team, browses the agents in the evaluator
      Then the evaluator does not show the agent "support-rh"
