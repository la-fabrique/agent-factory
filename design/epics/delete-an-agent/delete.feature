@ADR-5 @ADR-10
Feature: Delete an agent
  Paul deletes from the factory an agent he no longer needs, whatever its state. The agent and
  its workspace disappear; a published agent also leaves the platform and the chat.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: Paul deletes an agent from the factory, whatever its state

    @e2e
    Scenario: Paul deletes an agent he abandoned while describing it
      Given the assistant has started the agent "conges-paie"
      When Paul deletes the agent "conges-paie" in the factory
      Then the factory does not show the agent "conges-paie"

    Scenario: Paul deletes a ready agent
      Given the agent "notes-de-frais" is ready
      When Paul deletes the agent "notes-de-frais" in the factory
      Then the factory does not show the agent "notes-de-frais"

  @ADR-6 @ADR-8
  Rule: Deleting a published agent removes it from the platform and the chat

    @e2e
    Scenario: Paul deletes the published HR support agent
      Given the HR support agent is published
      When Paul deletes the agent "support-rh" in the factory
      Then the factory does not show the agent "support-rh"
      And the chat does not offer the agent "support-rh"
      And no agent "support-rh" runs on the platform

  Rule: A platform agent that the factory did not publish is never deleted

    Scenario: Paul tries to delete the assistant
      When Paul deletes the agent "builder-assistant" in the factory
      Then Paul sees why the agent is not deleted
      And the assistant still replies in the chat

  Rule: A deletion that fails leaves the agent as it was

    Scenario: The agent registry does not respond
      Given the HR support agent is published
      And the agent registry does not respond
      When Paul deletes the agent "support-rh" in the factory
      Then Paul sees why the agent is not deleted
      And the factory shows the agent "support-rh" in the state "Published"
      And the chat offers the agent "support-rh"

  Rule: A requested tool stays when the agent that needed it is deleted

    Scenario: Paul deletes the agent waiting for the payroll tool
      Given the tool "donnees-paie" is requested for the agent "conges-paie"
      When Paul deletes the agent "conges-paie" in the factory
      Then the factory shows the requested tool "donnees-paie" in the state "Requested"
      And the factory shows that no agent needs the requested tool "donnees-paie"

  Rule: The name of a deleted agent can be given again

    Scenario: The assistant starts a new agent under a deleted agent's name
      Given the assistant has started the agent "conges-paie"
      And Paul has deleted the agent "conges-paie" in the factory
      When the assistant starts the agent "conges-paie"
      Then the factory shows the agent "conges-paie" in the state "In progress"

  Rule: A new agent under a deleted agent's name is another agent

    Scenario: The assistant starts a new agent under the name of the agent Paul deleted
      Given the assistant has started the agent "conges-paie"
      And Paul has deleted the agent "conges-paie" in the factory
      When the assistant starts the agent "conges-paie"
      Then the factory tells the agent "conges-paie" apart from the deleted one

  Rule: The assistant cannot write in a deleted agent

    Scenario: The assistant writes in the agent Paul deleted
      Given the assistant has started the agent "conges-paie"
      And Paul has deleted the agent "conges-paie" in the factory
      When the assistant writes the file "need.md" of the agent "conges-paie"
      Then the assistant is told that the agent "conges-paie" was deleted
      And the factory does not show the agent "conges-paie"
