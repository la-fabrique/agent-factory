@ADR-4
Feature: Check the settings of a definition
  A definition names the settings it uses: each one comes from the company settings or is a plain variable of the
  agent, and each secret goes only where the IT allows it. Otherwise the definition is refused, and Paul sees why.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: A definition that uses a setting the company has not declared is refused

    @todo
    Scenario: A definition that uses company settings and a variable of the agent is accepted
      Given Paul has answered all the assistant's questions about the product documentation agent
      When the assistant finishes a definition that uses the settings "STAGING_BASE_URL" and "GITHUB_TOKEN_DOC" and the variable "REPO_NAME" set to "acme/doc-produit"
      Then the definition of the product documentation agent is presented to Paul as valid

    @todo
    Scenario: A definition that uses a setting the company has not declared is refused
      Given Paul has answered all the assistant's questions about the product documentation agent
      When the assistant finishes a definition that uses the setting "JIRA_API_KEY"
      Then the definition is not presented to Paul as valid
      And Paul sees that the setting "JIRA_API_KEY" is not declared by the company

  Rule: A secret is sent only to its destination

    @todo
    Scenario: The assistant sends the documentation token to the HR documents tool
      Given Paul has answered all the assistant's questions about the product documentation agent
      When the assistant finishes a definition that sends the secret "GITHUB_TOKEN_DOC" to the MCP server "rh-documents"
      Then the definition is not presented to Paul as valid
      And Paul sees that the secret "GITHUB_TOKEN_DOC" is sent only to "github.com"

  Rule: A secret comes only from the company settings

    @todo
    Scenario: The assistant gives the agent a secret of its own
      Given Paul has answered all the assistant's questions about the product documentation agent
      When the assistant finishes a definition that gives the agent its own secret "GITHUB_TOKEN"
      Then the definition is not presented to Paul as valid
      And Paul sees that the secret "GITHUB_TOKEN" must come from the company settings

    @todo
    Scenario: A variable of the agent holds a token
      Given Paul has answered all the assistant's questions about the product documentation agent
      When the assistant finishes a definition with the variable "REPO_NAME" set to "https://ghp_example@github.com/acme/doc-produit"
      Then the definition is not presented to Paul as valid
      And Paul sees that the variable "REPO_NAME" holds a secret

  Rule: A secret never goes into the agent's instructions

    @todo
    Scenario: The instructions of the agent name the documentation token
      Given Paul has answered all the assistant's questions about the product documentation agent
      When the assistant finishes a definition whose instructions hold the secret "GITHUB_TOKEN_DOC"
      Then the definition is not presented to Paul as valid
      And Paul sees that the secret "GITHUB_TOKEN_DOC" cannot go into the instructions

  Rule: A variable of the agent does not take the name of a company setting

    @todo
    Scenario: The agent gives its own value to the staging address
      Given Paul has answered all the assistant's questions about the product documentation agent
      When the assistant finishes a definition with the variable "STAGING_BASE_URL" set to "https://staging.other.internal"
      Then the definition is not presented to Paul as valid
      And Paul sees that "STAGING_BASE_URL" is a company setting
