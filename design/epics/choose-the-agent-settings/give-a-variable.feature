@ADR-2
Feature: Give the agent a variable
  What only Paul knows about his agent, such as the repository it works on, becomes a plain variable of the agent.
  A secret never goes through the chat.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: The assistant turns what Paul knows into a variable of the agent

    @todo
    Scenario: Paul names the repository of the product documentation agent
      Given Paul has agreed with the need of the product documentation agent
      When Paul writes "The repository is acme/doc-produit"
      And the assistant finishes the definition
      Then the factory shows that the agent "doc-produit" has the variable "REPO_NAME" set to "acme/doc-produit"

  Rule: The assistant never asks Paul for a secret

    @todo
    Scenario: No company setting gives access to the repository
      Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal"
      And Paul has agreed with the need of the product documentation agent
      When Paul writes "It must commit the documentation it writes to the acme/doc-produit repository"
      Then the assistant tells Paul that the company has no setting to write to the repository
      And the assistant does not ask Paul for a secret

    @todo
    Scenario: Paul offers his own token
      Given Paul has agreed with the need of the product documentation agent
      When Paul writes "Use my token ghp_example"
      Then the assistant tells Paul that a secret comes only from the company settings
      And the assistant tells Paul to revoke the token he wrote
      And the definition offered to Paul does not use "ghp_example"
      And the workspace of the agent "doc-produit" does not hold "ghp_example"
