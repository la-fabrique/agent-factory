@ADR-2 @ADR-4
Feature: Write a file
  The assistant keeps in the agent's workspace what it writes at each step, such as the need it
  understood. Only the definition follows its own path: it is checked first.

  Background:
    Given the assistant has started the agent "support-rh"

  Rule: The assistant writes any file of the workspace, except the definition

    Scenario: The assistant writes the need it understood
      When the assistant writes the file "need.md" of the agent "support-rh"
      Then the workspace of the agent "support-rh" holds the file "need.md"

    Scenario: The assistant writes a file in a folder
      When the assistant writes the file "evals/leave-balance.md" of the agent "support-rh"
      Then the workspace of the agent "support-rh" holds the file "evals/leave-balance.md"

    Scenario: A file outside the workspace is refused
      When the assistant writes the file "../other-agent/need.md" of the agent "support-rh"
      Then the assistant is told that the file is outside the workspace

    Scenario: The definition cannot be written as a plain file
      When the assistant writes the file "support-rh.yaml" of the agent "support-rh"
      Then the assistant is told that the definition must be submitted to be checked

  Rule: The definition enters the workspace only once it is checked

    Scenario: A checked definition is in the workspace
      Given the validated MCP servers are "rh-documents" and "calendrier-equipe"
      When the assistant finishes the definition
      Then the workspace of the agent "support-rh" holds the file "support-rh.yaml"

    Scenario: A refused definition is not in the workspace
      When the assistant finishes a definition that Docker Agent refuses
      Then the workspace of the agent "support-rh" does not hold the file "support-rh.yaml"

  @ADR-26
  Rule: A file that starts with "#!" is a program for whoever runs the agent

    @todo
    Scenario: A script the assistant writes is a program
      When the assistant writes the script "scripts/leave-dates.sh" of the agent "support-rh"
      Then the file "scripts/leave-dates.sh" of the agent "support-rh" is a program for whoever runs it

    @todo
    Scenario: A file that does not start with "#!" is not a program
      When the assistant writes the file "evals/leave-balance.md" of the agent "support-rh"
      Then the file "evals/leave-balance.md" of the agent "support-rh" is not a program for whoever runs it
