@ADR-27
Feature: Keep the examples of an agent
  The evaluator keeps Paul's examples with his agent, under the identity the factory gives it: an example that changes
  makes the evaluation out of date, and nothing comes back to another agent under the same name.

  Rule: The evaluator keeps the examples of an agent under the agent's identity, never its name

    @todo
    Scenario: Julie's new agent never gets the examples of Paul's deleted agent
      Given the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And Paul has deleted the agent "support-rh" in the factory
      And the assistant has started the agent "support-rh" for Julie
      When Julie opens the agent "support-rh" in the evaluator
      Then the evaluator shows no example of the agent "support-rh"

  Rule: A changed example makes the evaluation out of date

    @todo
    Scenario: Paul's example changes after the evaluation
      Given the agent "support-rh" is a draft
      And all the examples of the agent "support-rh" pass
      When the agent "support-rh" gets the example "How many RTT days do I get?" whose answer must say "12 days"
      Then the evaluator shows that the evaluation of the agent "support-rh" is out of date

  Rule: The evaluator forgets the examples of an agent the factory no longer knows

    @todo
    Scenario: The examples of a deleted agent are forgotten
      Given the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And Paul has deleted the agent "support-rh" in the factory
      When the evaluator reads the agent "support-rh" from the factory
      Then the evaluator keeps no example of Paul's agent "support-rh"
