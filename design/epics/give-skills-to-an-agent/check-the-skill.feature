@ADR-2
Feature: Check the skill
  Paul reads in the factory the skill the assistant wrote, and fixes it in the chat. The assistant writes the
  definition only once he agrees with it.

  Background:
    Given Paul has agreed with the need of the HR support agent
    And the assistant has written the skill "maternity-leave" of the agent "support-rh"

  Rule: Paul reads the skill in the factory from a link the assistant gives him

    @e2e
    Scenario: Paul opens the skill from the chat
      Given Paul is signed in to the factory
      When Paul opens the link to the skill the assistant gave him
      Then the factory shows the skill "maternity-leave"

  Rule: Paul's corrections go into the skill

    Scenario: Paul adds a step the assistant missed
      When Paul writes "First check the seniority"
      Then the skill "maternity-leave" of the agent "support-rh" mentions "seniority"
      And the assistant asks Paul to check the skill

    Scenario: Paul corrects the skill in a later conversation
      Given Paul opens a conversation with the assistant
      And Paul has asked the assistant to change the agent "support-rh"
      When Paul asks to add "First check the seniority" to the skill "maternity-leave"
      Then the skill "maternity-leave" of the agent "support-rh" mentions "seniority"
      And the skill "maternity-leave" of the agent "support-rh" keeps its other steps

  Rule: The assistant writes the definition only once Paul agrees with the skill

    Scenario: The assistant waits for Paul's agreement
      Then the assistant asks Paul to check the skill
      And no definition is offered to Paul yet

    Scenario: Paul agrees with the skill
      When Paul agrees with the skill
      Then a definition of the HR support agent is offered to Paul
      And the definition of the HR support agent uses its skills
