@ADR-2
Feature: Choose a company setting
  The assistant offers Paul the variables and secrets the IT declared that his agent needs, saying what each is for;
  his agent uses them only once he agrees.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: The assistant offers the company settings that serve the need

    @todo
    Scenario: The product documentation agent needs to write to its repository
      Given Paul has agreed with the need of the product documentation agent
      When Paul writes "It must commit the documentation it writes to the acme/doc-produit repository"
      Then the assistant offers Paul the company setting "GITHUB_TOKEN_DOC"
      And the assistant tells Paul that the token gives "Write access to the acme/doc-* repositories"
      And the assistant does not offer Paul the company setting "STAGING_BASE_URL"

  Rule: A company setting is used only once Paul agrees

    @todo
    Scenario: Paul agrees to the token
      Given the assistant has offered Paul the company setting "GITHUB_TOKEN_DOC"
      When Paul agrees to the company setting
      And the assistant finishes the definition
      Then the factory shows that the agent "doc-produit" uses the company secret "GITHUB_TOKEN_DOC"

    @todo
    Scenario: Paul declines the token
      Given the assistant has offered Paul the company setting "GITHUB_TOKEN_DOC"
      When Paul declines the company setting
      And the assistant finishes the definition
      Then the factory shows that the agent "doc-produit" uses no setting
