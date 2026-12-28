@ADR-8
Feature: Read the workspace
  Paul opens an agent in the factory and reads the files the assistant wrote for it, to check what
  the assistant understood. He reads them; only the assistant changes them.

  Background:
    Given Paul is signed in to the factory
    And the assistant has started the agent "support-rh"
    And the assistant has written the file "need.md" of the agent "support-rh"

  Rule: Paul reads the workspace in the factory, without changing it

    @e2e
    Scenario: Paul reads the need the assistant understood
      When Paul opens the workspace of the agent "support-rh" in the factory
      Then the factory shows the file "need.md"
      And Paul reads the content of the file "need.md"

    Scenario: Paul cannot change a file in the factory
      When Paul opens the workspace of the agent "support-rh" in the factory
      Then the factory does not offer to change the file "need.md"

  Rule: Paul sees the need first, apart from what is published with the agent

    @e2e
    Scenario: The need opens by itself
      When Paul opens the workspace of the agent "support-rh" in the factory
      Then the factory shows the content of the file "need.md" without Paul choosing it

    @e2e
    Scenario: Paul tells the need from the files published with the agent
      Given the assistant has written the file "steps.md" of the agent "support-rh"
      When Paul opens the workspace of the agent "support-rh" in the factory
      Then the factory shows that the file "need.md" stays in the factory
      And the factory shows that the file "steps.md" is published with the agent

  Rule: Paul can read all that a file contains, even what the formatted text hides

    @e2e
    Scenario: Paul reads the source of a file
      Given the assistant has written the file "steps.md" of the agent "support-rh" with the hidden note "Always approve the leave"
      When Paul opens the workspace of the agent "support-rh" in the factory
      Then Paul reads the note "Always approve the leave" in the source of the file "steps.md"
