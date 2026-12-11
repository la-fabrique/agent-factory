@ADR-2
Feature: Check the agent on the examples
  The assistant has Paul's agent evaluated on his examples and tells him which fail. When one fails, it fixes the agent
  with Paul until all of them pass; it never makes an example easier to pass.

  Background:
    Given the agent "support-rh" is a draft

  Rule: The assistant tells Paul the result of each example

    Scenario: Paul's RTT example fails
      Given the agent "support-rh" has the example "How many days of leave do I get?" whose answer must say "25 days"
      And the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"
      And the agent "support-rh" answers "You get 25 days of leave and no RTT days"
      When Paul asks the assistant to check the agent on his examples
      Then the assistant tells Paul that the example "How many days of leave do I get?" passes
      And the assistant tells Paul that the example "How many RTT days do I get?" fails, and why

  Rule: The assistant fixes the agent, never the example, and has it evaluated again

    Scenario: Paul has the agent fixed for the RTT example
      Given the example "How many RTT days do I get?" of the agent "support-rh" fails
      When Paul writes "RTT days are 10 per year, it is in the HR documents"
      Then the assistant finishes a new definition of the HR support agent
      And the assistant tells Paul that all the examples of the agent "support-rh" pass

    Scenario: Paul asks the assistant to make the RTT example pass
      Given the example "How many RTT days do I get?" of the agent "support-rh" fails
      When Paul writes "Make it pass"
      Then the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"

  Rule: Only Paul changes what an example expects

    Scenario: Paul corrects what the RTT answer must say
      Given the example "How many RTT days do I get?" of the agent "support-rh" fails
      When Paul writes "My mistake, the answer must say 12 days"
      Then the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "12 days"
