@ADR-27
Feature: Evaluate the agent on its examples
  The assistant has the HR support agent evaluated: the evaluator reads the agent from the factory, runs each of
  Paul's examples on it and tells, example by example, whether the answer says what Paul expects, and why not.

  Rule: The evaluator runs every example on the agent the factory gives it

    @todo
    Scenario: The assistant has the HR support agent evaluated
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      When the assistant evaluates the agent "support-rh"
      Then the evaluator shows the result of the 2 examples of the agent "support-rh"

    @todo
    Scenario: An agent without examples is not evaluated
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has no example
      When the assistant evaluates the agent "support-rh"
      Then the assistant is told that the agent "support-rh" has no example to evaluate

    @todo
    Scenario: An agent the factory refuses to give is not evaluated
      Given the assistant has started the agent "support-rh"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      When the assistant evaluates the agent "support-rh"
      Then the assistant is told that the agent "support-rh" has no definition to evaluate

  Rule: Each example passes or fails, with why it fails

    @todo
    Scenario: The assistant tells Paul which example fails, and why
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And the agent "support-rh" answers "You get 25 days of leave and no RTT days"
      When the assistant evaluates the agent "support-rh"
      Then the assistant tells Paul that the example "How many days of leave do I get?" passes
      And the assistant tells Paul that the example "How many RTT days do I get?" fails, and why

  Rule: The evaluator gives the factory the result of each evaluation

    @todo
    Scenario: The factory shows the result the evaluator gave
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And the agent "support-rh" answers "You get 25 days of leave and no RTT days"
      When the assistant evaluates the agent "support-rh"
      Then the factory shows that 1 of the 2 examples of the agent "support-rh" pass
