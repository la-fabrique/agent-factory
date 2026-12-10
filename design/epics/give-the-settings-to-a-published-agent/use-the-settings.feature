@ADR-19
Feature: Use the settings once published
  The published agent uses the variables and secrets it names. A secret is added on the way to its destination: the
  agent never holds its value, so nobody can get it by talking with the agent.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: The published agent uses each setting it names

    @todo
    Scenario: The published product documentation agent uses its settings
      Given the product documentation agent is ready and uses "STAGING_BASE_URL" and "GITHUB_TOKEN_DOC"
      When Paul asks the assistant to publish the agent
      Then the agent "doc-produit" reads "https://staging.acme.internal" in "STAGING_BASE_URL"
      And the agent "doc-produit" reaches "github.com" with the secret "GITHUB_TOKEN_DOC"

  Rule: The published agent never holds the value of a secret

    @todo
    Scenario: Marie asks the agent for its token
      Given the product documentation agent is published and uses "GITHUB_TOKEN_DOC"
      When Marie asks the agent "doc-produit" to show its environment
      Then the reply of the agent "doc-produit" does not hold the value of the secret "GITHUB_TOKEN_DOC"

    @todo
    Scenario: The factory publishes the agent without the value of the secret
      Given the product documentation agent is ready and uses "GITHUB_TOKEN_DOC"
      When Paul asks the assistant to publish the agent
      Then nothing the factory writes holds the value of the secret "GITHUB_TOKEN_DOC"

  Rule: A new value of a company setting reaches the agent at its next publication at the latest

    @todo
    Scenario: The IT renews the documentation token
      Given the product documentation agent is published and uses "GITHUB_TOKEN_DOC"
      And the IT gives a new value to the company setting "GITHUB_TOKEN_DOC"
      When Paul asks the assistant to publish the agent
      Then the agent "doc-produit" reaches "github.com" with the new value of "GITHUB_TOKEN_DOC"

  Rule: A company setting withdrawn since the agent was declared ready blocks its publication

    @todo
    Scenario: The IT withdraws the token before the publication
      Given the product documentation agent is ready and uses "STAGING_BASE_URL" and "GITHUB_TOKEN_DOC"
      And the IT withdraws the company setting "GITHUB_TOKEN_DOC"
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published
