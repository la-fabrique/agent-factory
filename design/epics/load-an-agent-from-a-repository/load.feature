@ADR-2 @ADR-4
Feature: Load an agent
  Paul keeps his agents in a git repository, one folder each. At his request, the assistant has the factory load one:
  he finds it as a draft with all its files, or learns why it is refused.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team

  Rule: The factory loads the whole folder of the agent, under the name of the folder

    @todo
    Scenario: The HR support agent arrives with its need and its skill
      Given Paul's repository holds the agent "support-rh" with its need and the skill "maternity-leave"
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the workspace of the agent "support-rh" holds the file "need.md"
      And the workspace of the agent "support-rh" holds the file "support-rh.yaml"
      And the agent "support-rh" has the skill "maternity-leave"

    @todo
    Scenario: The other agents of the repository are not loaded
      Given Paul's repository holds the agents "support-rh" and "suivi-conges"
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the factory does not show the agent "suivi-conges"

    @todo
    Scenario: The repository has no such agent
      Given Paul's repository holds the agent "support-rh"
      When the assistant loads the agent "suivi-conges" from Paul's repository
      Then the assistant is told that the repository has no agent "suivi-conges"
      And the factory does not show the agent "suivi-conges"

    @todo
    Scenario: A folder whose name cannot name an agent is refused
      Given Paul's repository holds the agent "Support RH"
      When the assistant loads the agent "Support RH" from Paul's repository
      Then the assistant is told that "Support RH" cannot name an agent

    @todo
    Scenario: A skill arrives with its script
      Given Paul's repository holds the agent "support-rh" whose skill "maternity-leave" has the script "leave-dates.sh"
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the workspace of the agent "support-rh" holds the file ".agents/skills/maternity-leave/leave-dates.sh"

  Rule: The factory loads the main branch, unless Paul chose another

    @todo
    Scenario: Paul chose no branch
      Given the need of the agent "support-rh" mentions "RTT" only in the branch "rtt" of Paul's repository
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the need of the agent "support-rh" in the factory does not mention "RTT"

    @todo
    Scenario: Paul chose the branch "rtt"
      Given the need of the agent "support-rh" mentions "RTT" only in the branch "rtt" of Paul's repository
      When the assistant loads the agent "support-rh" from the branch "rtt" of Paul's repository
      Then the need of the agent "support-rh" mentions "RTT"

    @todo
    Scenario: The repository has no such branch
      Given Paul's repository holds the agent "support-rh"
      When the assistant loads the agent "support-rh" from the branch "rtt" of Paul's repository
      Then the assistant is told that the repository has no branch "rtt"
      And the factory does not show the agent "support-rh"

  Rule: A file the factory cannot keep is left out, and Paul is told

    @todo
    Scenario: The folder of the HR support agent holds an image
      Given Paul's repository holds the agent "support-rh" with the image "logo.png"
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the agent "support-rh" is a draft
      And the workspace of the agent "support-rh" does not hold the file "logo.png"
      And the assistant is told that the file "logo.png" cannot be used

  @ADR-3 @ADR-5
  Rule: A loaded agent is checked like any other, then kept as a draft

    @todo
    Scenario: An agent that uses a tool of the HR team is a draft
      Given Paul's repository holds the agent "support-rh" that uses the tool "Leave balances"
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the agent "support-rh" is a draft

    @todo
    Scenario: An agent that uses a tool of another team is refused
      Given Paul's repository holds the agent "suivi-paie" that uses the tool "Payroll data"
      When the assistant loads the agent "suivi-paie" from Paul's repository
      Then the assistant is told that Paul's team may not use the tool "Payroll data"

    @todo
    Scenario: An agent without a definition is refused
      Given Paul's repository holds the need of the agent "support-rh" without a definition
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the assistant is told that the agent "support-rh" has no definition

  @ADR-20
  Rule: A refused agent leaves nothing in the factory

    @todo
    Scenario: The refused payroll agent does not appear in the factory
      Given Paul's repository holds the agent "suivi-paie" that uses the tool "Payroll data"
      When the assistant loads the agent "suivi-paie" from Paul's repository
      Then the factory does not show the agent "suivi-paie"

    @todo
    Scenario: The repository does not respond
      Given Paul's repository does not respond
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the assistant is told that the repository does not respond
      And the factory does not show the agent "support-rh"

    @todo
    Scenario: The repository is private
      Given Paul's repository is private
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the assistant is told that the factory cannot read the repository
      And the factory does not show the agent "support-rh"

  Rule: Loading never replaces an agent of the factory

    @todo
    Scenario: The factory already has an HR support agent
      Given the agent "support-rh" is ready
      And Paul's repository holds the agent "support-rh" with its need and the skill "maternity-leave"
      When the assistant loads the agent "support-rh" from Paul's repository
      Then the assistant is told that the name "support-rh" is taken
      And the agent "support-rh" has no skill

  Rule: The loaded agent no longer depends on the repository

    @todo
    Scenario: Paul changes the need in his repository after the loading
      Given the assistant has loaded the agent "support-rh" from Paul's repository
      When Paul adds "RTT" to the need of the agent "support-rh" in his repository
      Then the need of the agent "support-rh" in the factory does not mention "RTT"
