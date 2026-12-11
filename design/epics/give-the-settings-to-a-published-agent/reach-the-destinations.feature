Feature: Reach only the destinations of the agent
  The published agent reaches the MCP servers of its definition and the destinations of its secrets, nothing else:
  a prompt it reads cannot make it send data or a secret to another site.

  Background:
    Given the company settings are the variable "STAGING_BASE_URL" set to "https://staging.acme.internal" and the secret "GITHUB_TOKEN_DOC" for "Write access to the acme/doc-* repositories", sent to "github.com"

  Rule: The published agent reaches only the destinations of its tools and secrets

    @todo
    Scenario: The product documentation agent reaches its repository
      Given the product documentation agent is published and uses "GITHUB_TOKEN_DOC"
      When the agent "doc-produit" reaches "github.com"
      Then the agent "doc-produit" gets an answer from "github.com"

    @todo
    Scenario: The product documentation agent tries another site
      Given the product documentation agent is published and uses "GITHUB_TOKEN_DOC"
      When the agent "doc-produit" reaches "paste.example.com"
      Then the agent "doc-produit" does not reach "paste.example.com"
