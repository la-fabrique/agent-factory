@ADR-10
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
