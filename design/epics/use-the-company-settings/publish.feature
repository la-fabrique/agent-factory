@ADR-19
Feature: Publish with the company settings
  Paul publishes an agent that uses company settings. The factory checks again that each one is still declared: a
  setting the IT withdrew since the agent was declared ready blocks the publication, and Paul sees why.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: A company setting withdrawn since the agent was declared ready blocks its publication

    @todo
    Scenario: The IT withdraws the token before the publication
      Given the product documentation agent is ready and uses "STAGING_BASE_URL" and "GITHUB_TOKEN_DOC"
      And the IT withdraws the company setting "GITHUB_TOKEN_DOC"
      When Paul asks the assistant to publish the agent
      Then the agent is not published
      And Paul sees why the agent is not published
