@ADR-19
Feature: Run the published agent
  The factory sends the agent Paul publishes to the company's deployer, which starts it on its runtime and offers it
  in the chat. The agent registry only lists the agents; the factory never touches the runtime.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"

  Rule: The deployer runs the agent the factory publishes

    Scenario: The deployer runs the HR support agent
      Given the HR support agent is ready
      When Paul asks the assistant to publish the agent
      Then the deployer runs the agent "support-rh"
      And the agent registry runs no agent
      And the chat offers the agent "support-rh"

    Scenario: The deployer does not respond
      Given the HR support agent is ready
      And the deployer does not respond
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published
      And the chat does not offer the agent "support-rh"

  Rule: Publishing an agent again unchanged keeps it as it runs

    Scenario: Paul publishes the HR support agent again unchanged
      Given the HR support agent is published
      When Paul asks the assistant to publish the agent
      Then the deployer keeps the agent "support-rh" running without restarting it

  Rule: An agent that does not start is not published

    Scenario: The HR support agent does not start
      Given the HR support agent is ready
      And the agent "support-rh" cannot start
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published
      And no agent "support-rh" runs on the platform

  Rule: The factory never holds the agent's credentials

    Scenario: The deployer draws the HR support agent's token and LLM key
      Given the HR support agent is ready
      When Paul asks the assistant to publish the agent
      Then nothing the factory writes holds the token or the LLM key of the agent "support-rh"

  Rule: A deletion the deployer does not confirm leaves the agent as it was

    Scenario: The deployer does not respond when Paul deletes the HR support agent
      Given the HR support agent is published
      And the deployer does not respond
      When Paul deletes the agent "support-rh" in the factory
      Then Paul sees why the agent is not deleted
      And the factory shows the agent "support-rh" in the state "Published"
      And the chat offers the agent "support-rh"
