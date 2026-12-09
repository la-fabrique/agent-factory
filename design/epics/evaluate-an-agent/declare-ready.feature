@ADR-5 @ADR-10
Feature: Declare ready an evaluated agent
  Evaluating is optional, but an agent whose examples fail on its last definition cannot be declared ready: Paul
  sees why.

  Rule: An agent whose examples fail on its last definition cannot be declared ready

    @todo @e2e
    Scenario: Paul declares ready the agent whose RTT example fails
      Given the agent "support-rh" is a draft
      And the example "How many RTT days do I get?" of the agent "support-rh" fails
      When Paul declares the agent "support-rh" ready in the factory
      Then the agent "support-rh" is not ready
      And Paul sees why the agent is not ready

    @todo
    Scenario: Paul declares ready the agent whose examples all pass
      Given the agent "support-rh" is a draft
      And all the examples of the agent "support-rh" pass
      When Paul declares the agent "support-rh" ready in the factory
      Then the factory shows the agent "support-rh" in the state "Ready"

    @todo
    Scenario: Paul declares ready the agent he never evaluated
      Given the agent "support-rh" is a draft
      And the agent "support-rh" has no example
      When Paul declares the agent "support-rh" ready in the factory
      Then the factory shows the agent "support-rh" in the state "Ready"

    @todo
    Scenario: Paul declares the agent ready in the chat while an example fails
      Given the agent "support-rh" is a draft
      And the example "How many RTT days do I get?" of the agent "support-rh" fails
      When Paul tells the assistant that the agent "support-rh" is ready
      Then the agent "support-rh" is not ready
