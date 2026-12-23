@ADR-4 @ADR-5 @ADR-17
Feature: Publish the new version
  Paul's new definition waits as a draft while his colleagues keep talking with the published version. Once Paul
  declares it ready and publishes it, the new version replaces the previous one under the same name.

  Background:
    Given the agent "support-rh" is published
    And Paul has asked the assistant to change the agent "support-rh"

  Rule: The published version stays in service until the new one is published

    Scenario: The new definition waits as a draft
      When the assistant finishes a new definition of the HR support agent
      Then the agent "support-rh" is not ready
      And the deployer still runs the previous version of the agent "support-rh"

    Scenario: Paul asks to publish the new version before declaring it ready
      Given the assistant has finished a new definition of the HR support agent
      When Paul asks the assistant to publish the agent
      Then Paul sees why the agent is not published
      And the deployer still runs the previous version of the agent "support-rh"

  Rule: Publishing the new version replaces the previous one

    Scenario: Paul publishes the new version
      Given the assistant has finished a new definition of the HR support agent
      And Paul tells the assistant that the agent is ready
      When Paul asks the assistant to publish the agent
      Then the assistant tells Paul that the agent "support-rh" is published
      And the deployer runs the new version of the agent "support-rh"
