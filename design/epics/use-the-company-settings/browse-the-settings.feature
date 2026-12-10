Feature: Browse the company settings
  Paul sees the variables and secrets the IT has declared: those the assistant can offer for his agents. A secret
  shows what it is for and where it is sent, never its value.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: The factory lists the company settings, without the value of a secret

    @todo @e2e
    Scenario: Paul browses the company settings
      When Paul browses the company settings in the factory
      Then the factory shows the variable "STAGING_BASE_URL" set to "https://staging.acme.internal"
      And the factory shows the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"
      And the factory does not show the value of the secret "GITHUB_TOKEN_DOC"

    @todo
    Scenario: The assistant reads the company settings
      When the assistant reads the company settings
      Then the assistant is told of the variable "STAGING_BASE_URL" and the secret "GITHUB_TOKEN_DOC"
      And the assistant is not told the value of the secret "GITHUB_TOKEN_DOC"

  Rule: The factory shows which agents use a company setting

    @todo @e2e
    Scenario: The IT checks who uses the documentation token
      Given the product documentation agent is a draft that uses "GITHUB_TOKEN_DOC"
      When Paul browses the company settings in the factory
      Then the factory shows that the secret "GITHUB_TOKEN_DOC" is used by the agent "doc-produit"
      And the factory shows that the variable "STAGING_BASE_URL" is used by no agent
