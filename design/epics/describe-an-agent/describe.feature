@ADR-1 @ADR-2
Feature: Describe the wanted agent
  Paul explains in a few words the agent he wants. The assistant asks him the questions
  it needs, has him check the need it understood, then offers a definition.

  Rule: The assistant asks questions as long as the need is incomplete

    Scenario: Paul describes a vague need and the assistant asks him questions
      Given Paul opens a conversation with the assistant
      When Paul writes "I want an agent that answers employees about leave"
      Then the assistant asks Paul at least one question
      And no definition is offered to Paul yet

    Scenario: Paul has agreed with the need and the assistant offers a definition
      Given Paul has agreed with the need of the HR support agent
      When Paul answers all the assistant's questions
      Then a definition of the HR support agent is offered to Paul
