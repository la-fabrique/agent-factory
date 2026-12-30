@ADR-22 @ADR-4
Feature: Load an agent
  The assistant read an agent in Paul's git repository and hands it to the factory in one go. Paul finds it as a
  draft with all its files, or the assistant learns why it is refused and nothing is kept.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: The factory takes the whole agent in one go, under the name the assistant gives

    Scenario: The HR support agent arrives with its need and its skill
      When the assistant loads the agent "support-rh" with its need and the skill "maternity-leave"
      Then the workspace of the agent "support-rh" holds the file "need.md"
      And the workspace of the agent "support-rh" holds the file "support-rh.yaml"
      And the agent "support-rh" has the skill "maternity-leave"

    Scenario: A skill arrives with its script
      When the assistant loads the agent "support-rh" whose skill "maternity-leave" has the script "leave-dates.sh"
      Then the workspace of the agent "support-rh" holds the file ".agents/skills/maternity-leave/leave-dates.sh"

    Scenario: A name that cannot name an agent is refused
      When the assistant loads the agent "Support RH" with its need
      Then the assistant is told that "Support RH" cannot name an agent
      And the factory does not show the agent "support-rh"

  @ADR-3 @ADR-5
  Rule: A loaded agent is checked like any other, then kept as a draft

    Scenario: An agent that uses a tool of the HR team is a draft
      When the assistant loads the agent "support-rh" that uses the tool "Leave balances"
      Then the agent "support-rh" is a draft

    Scenario: An agent that uses a tool of another team is refused
      When the assistant loads the agent "suivi-paie" that uses the tool "Payroll data"
      Then the assistant is told that Paul's team may not use the tool "Payroll data"

    Scenario: An agent without a definition is refused
      When the assistant loads the agent "support-rh" with its need and no definition
      Then the assistant is told that the agent "support-rh" has no definition

  @ADR-20
  Rule: A refused agent leaves nothing in the factory

    Scenario: The refused payroll agent does not appear in the factory
      When the assistant loads the agent "suivi-paie" that uses the tool "Payroll data"
      Then the factory does not show the agent "suivi-paie"

    Scenario: One refused file refuses the whole agent
      When the assistant loads the agent "support-rh" with the file "../other-agent/need.md"
      Then the assistant is told that the file is outside the workspace
      And the factory does not show the agent "support-rh"

  Rule: Loading never replaces an agent of the factory

    Scenario: The factory already has an HR support agent
      Given the agent "support-rh" is ready
      When the assistant loads the agent "support-rh" with its need and the skill "maternity-leave"
      Then the assistant is told that the name "support-rh" is taken
      And the agent "support-rh" has no skill

  Rule: A loaded agent holds 100 KB at most

    Scenario: An HR support agent of more than 100 KB is refused
      When the assistant loads the agent "support-rh" with files of more than 100 KB in all
      Then the assistant is told that a loaded agent holds 100 KB at most
      And the factory does not show the agent "support-rh"
