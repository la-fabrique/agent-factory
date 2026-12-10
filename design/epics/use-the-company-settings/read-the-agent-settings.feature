@ADR-10
Feature: Read the settings of an agent
  In the factory, Paul sees which variables and secrets his agent uses and where each comes from, while he prepares
  it and once it is published. He reads the value of a variable, never that of a secret.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: The factory shows the settings an agent uses, without the value of a secret

    @todo @e2e
    Scenario: Paul reads the settings of the product documentation agent
      Given the product documentation agent is a draft that uses "GITHUB_TOKEN_DOC" and the variable "REPO_NAME" set to "acme/doc-produit"
      When Paul opens the agent "doc-produit" from the factory
      Then the factory shows that the agent "doc-produit" uses the company secret "GITHUB_TOKEN_DOC", sent to "github.com"
      And the factory shows that the agent "doc-produit" has the variable "REPO_NAME" set to "acme/doc-produit"
      And the factory does not show the value of the secret "GITHUB_TOKEN_DOC"

    @todo
    Scenario: An agent without settings
      Given the HR support agent is a draft
      When Paul opens the agent "support-rh" from the factory
      Then the factory shows that the agent "support-rh" uses no setting

    @todo
    Scenario: An agent that uses a withdrawn setting
      Given the product documentation agent is a draft that uses "GITHUB_TOKEN_DOC"
      And the IT withdraws the company setting "GITHUB_TOKEN_DOC"
      When Paul opens the agent "doc-produit" from the factory
      Then the factory shows that the agent "doc-produit" uses the withdrawn setting "GITHUB_TOKEN_DOC"
