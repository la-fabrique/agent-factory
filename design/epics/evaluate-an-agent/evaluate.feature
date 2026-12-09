@ADR-2 @ADR-10 @ADR-14
Feature: Evaluate the agent on its examples
  The factory runs each of Paul's examples on the last definition of his agent and shows, example by example, whether
  the answer says what Paul expects, and why not.

  Rule: The factory runs every example on the agent's last definition

    @todo
    Scenario: The assistant has the HR support agent evaluated
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      When the assistant evaluates the agent "support-rh"
      Then the factory shows the result of the 2 examples of the agent "support-rh"

    @todo
    Scenario: An agent without examples is not evaluated
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has no example
      When the assistant evaluates the agent "support-rh"
      Then the assistant is told that the agent "support-rh" has no example to evaluate

    @todo
    Scenario: An agent without a definition is not evaluated
      Given the assistant has started the agent "support-rh"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      When the assistant evaluates the agent "support-rh"
      Then the assistant is told that the agent "support-rh" has no definition to evaluate

  Rule: Each example passes or fails, with why it fails

    @todo @e2e
    Scenario: Paul sees which of his examples fail, and why
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And the agent "support-rh" answers "You get 25 days of leave and no RTT days"
      When the assistant evaluates the agent "support-rh"
      And Paul opens the evaluation of the agent "support-rh" in the factory
      Then the factory shows that the example "How many days of leave do I get?" passes
      And the factory shows that the example "How many RTT days do I get?" fails
      And Paul sees why the example "How many RTT days do I get?" fails

    @todo @e2e
    Scenario: Paul sees the evaluation next to the agent's state
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And the agent "support-rh" answers "You get 25 days of leave and no RTT days"
      And the assistant evaluates the agent "support-rh"
      When Paul browses the agents in the factory
      Then the factory shows the agent "support-rh" in the state "Draft"
      And the factory shows that 1 of the 2 examples of the agent "support-rh" pass

  Rule: A new definition or a changed example makes the evaluation out of date

    @todo
    Scenario: The assistant changes the HR support agent after its evaluation
      Given the agent "support-rh" is a draft
      And all the examples of the agent "support-rh" pass
      When the assistant finishes a new definition of the HR support agent
      Then the factory shows that the evaluation of the agent "support-rh" is out of date

    @todo
    Scenario: Paul's example changes after the evaluation
      Given the agent "support-rh" is a draft
      And all the examples of the agent "support-rh" pass
      When the agent "support-rh" gets the example "How many RTT days do I get?" whose answer must say "12 days"
      Then the factory shows that the evaluation of the agent "support-rh" is out of date
