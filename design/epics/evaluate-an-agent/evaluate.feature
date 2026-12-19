@ADR-10 @ADR-27
Feature: Evaluate the agent on its examples
  The factory shows, example by example, the result the evaluator gave for Paul's examples: whether the answer says
  what Paul expects, and why not.

  Rule: Each example passes or fails, with why it fails

    @e2e
    Scenario: Paul sees which of his examples fail, and why
      Given the agent "support-rh" is a draft
      And the evaluator gave the result where "How many days of leave do I get?" passes and "How many RTT days do I get?" fails for the agent "support-rh"
      When Paul opens the evaluation of the agent "support-rh" in the factory
      Then the factory shows that the example "How many days of leave do I get?" passes
      And the factory shows that the example "How many RTT days do I get?" fails
      And Paul sees why the example "How many RTT days do I get?" fails

  Rule: A new definition or a changed example makes the evaluation out of date

    Scenario: Paul's example changes after the evaluation
      Given the agent "support-rh" is a draft
      And the evaluator gave the result "5 of 5 examples pass" for the last definition of the agent "support-rh"
      When the evaluator tells the factory that an example of the agent "support-rh" changed
      Then the factory shows that the evaluation of the agent "support-rh" is out of date
