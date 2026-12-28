@ADR-2
Feature: Give a skill
  Paul explains a procedure his agent must follow. The assistant offers to make it a skill of the agent, and
  writes it only once he agrees.

  Background:
    Given Paul has agreed with the need of the HR support agent

  Rule: The assistant writes a skill only once Paul agrees to it

    Scenario: The assistant offers to make a skill of Paul's procedure
      When Paul explains to the assistant how to handle a maternity leave
      Then the assistant offers Paul the skill "maternity-leave"
      And the agent "support-rh" has no skill

    Scenario: Paul agrees to the skill
      Given the assistant has offered Paul the skill "maternity-leave"
      When Paul agrees to the skill
      Then the agent "support-rh" has the skill "maternity-leave"
      And the skill "maternity-leave" of the agent "support-rh" holds the steps Paul explained

    Scenario: Paul declines the skill
      Given the assistant has offered Paul the skill "maternity-leave"
      When Paul declines the skill
      Then the agent "support-rh" has no skill
