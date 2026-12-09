@ADR-2
Feature: Give examples
  The assistant offers Paul as many examples as it can, edge cases and out-of-scope questions included; Paul accepts
  or declines each one and adds the questions his team asks. Only the examples Paul accepts are kept.

  Rule: The assistant offers examples and asks Paul for his own once the definition is accepted

    @todo
    Scenario: The assistant offers examples for the HR support agent
      Given Paul has agreed with the need of the HR support agent
      When the assistant finishes the definition
      Then the assistant offers Paul examples, each with what the answer must say
      And the assistant offers Paul an example of a question the agent must not answer
      And the assistant asks Paul for questions his team asks, with what the answer must say

  Rule: An example is kept only once Paul accepts it

    @todo
    Scenario: Paul accepts an example the assistant offers
      Given the assistant has offered the example "Can I book my train for a business trip?" whose answer must say "only answers about leave"
      When Paul accepts the example "Can I book my train for a business trip?"
      Then the agent "support-rh" has the example "Can I book my train for a business trip?" whose answer must say "only answers about leave"

    @todo
    Scenario: Paul declines an example the assistant offers
      Given the assistant has offered the example "Can I book my train for a business trip?" whose answer must say "only answers about leave"
      When Paul declines the example "Can I book my train for a business trip?"
      Then the agent "support-rh" has no example "Can I book my train for a business trip?"

  Rule: An example is a question and what the answer must say, in Paul's words

    @todo
    Scenario: Paul gives an example
      Given the HR support agent is a draft
      When Paul writes "If someone asks 'How many RTT days do I get?', it must say 10 days"
      Then the agent "support-rh" has the example "How many RTT days do I get?" whose answer must say "10 days"

    @todo
    Scenario: Paul gives a question without saying what the answer must say
      Given the HR support agent is a draft
      When Paul writes "It should handle 'Can I carry over my RTT days?'"
      Then the assistant asks Paul what the answer must say
      And the agent "support-rh" has no example "Can I carry over my RTT days?"
