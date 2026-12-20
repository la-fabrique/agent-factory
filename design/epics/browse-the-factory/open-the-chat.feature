@ADR-9
Feature: Open the chat
  Paul goes from the factory to the company's chat, where he describes a new agent with the assistant or
  chats with a published agent.

  Rule: The factory leads to the company's chat

    @e2e
    Scenario: Paul opens the chat from the factory
      Given Paul is signed in to the factory
      When Paul opens the chat from the factory
      Then Paul arrives in the company's chat

    Scenario: No chat is configured for the factory
      Given no chat is configured for the factory
      When Paul is signed in to the factory
      Then the factory does not offer to open the chat

  Rule: The factory leads to the assistant to describe a new agent

    @e2e
    Scenario: Paul describes a new agent from the factory
      Given Paul is signed in to the factory
      When Paul chooses to describe a new agent from the factory
      Then the chat opens a new conversation with the agent "factory-builder-agent"

    Scenario: Without a chat, the factory does not offer to describe a new agent
      Given no chat is configured for the factory
      When Paul is signed in to the factory
      Then the factory does not offer to describe a new agent
