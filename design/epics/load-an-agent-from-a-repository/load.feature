@ADR-25 @ADR-23 @ADR-24
Feature: Load an agent
  Paul loads an agent from the factory: he chooses a repository a platform administrator configured and gives the
  folder of the agent. He finds it as a draft with all its files, unchanged, or reads why nothing is kept.

  Background:
    Given the IT has prepared the tool "Leave balances" for the "human-resources" team and the tool "Payroll data" for the "payroll-managers" team
    And Paul is in the "human-resources" team
    And a platform administrator has configured the repository "agents-backup" for the backups
    And Paul is signed in to the factory

  Rule: The factory offers to load an agent only when a repository is configured

    @e2e
    Scenario: No repository is configured
      Given a platform administrator has configured no repository for the backups
      When Paul opens the factory
      Then the factory does not offer to load an agent

    Scenario: A loading asked without a configured repository is refused
      Given a platform administrator has configured no repository for the backups
      When Paul loads the agent from the folder "support-rh" in the factory
      Then Paul sees why the agent is not loaded

    Scenario: A repository is configured
      When Paul opens the factory
      Then the factory offers to load an agent

  Rule: Paul chooses the repository among those configured

    @e2e
    Scenario: Paul loads the HR support agent from the repository of the HR team
      Given a platform administrator has configured the repository "hr-agents" for the backups
      And the repository "hr-agents" holds the agent "support-rh" in the folder "support-rh"
      When Paul loads the agent from the folder "support-rh" of the repository "hr-agents" in the factory
      Then the factory shows the agent "support-rh" in the state "Draft"

    Scenario: A repository nobody configured is refused
      When Paul loads the agent from the folder "support-rh" of the repository "paul-agents" in the factory
      Then Paul sees why the agent is not loaded
      And the factory does not show the agent "support-rh"

  Rule: Paul says where the folder of the agent is, from the root of the repository

    Scenario: Only the HR support agent is loaded from the folder "agents"
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/support-rh"
      And the repository "agents-backup" holds the agent "suivi-conges" in the folder "agents/suivi-conges"
      When Paul loads the agent from the folder "agents/support-rh" in the factory
      Then the agent "support-rh" is a draft
      And the factory does not show the agent "suivi-conges"

    Scenario: The repository has no such folder
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/support-rh"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then Paul sees why the agent is not loaded
      And the factory does not show the agent "support-rh"

    Scenario: A folder outside the repository is refused
      When Paul loads the agent from the folder "../support-rh" in the factory
      Then Paul sees why the agent is not loaded

  Rule: The agent takes the name of its folder

    Scenario: The agent of the folder "agents/hr/support-rh" is named "support-rh"
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/hr/support-rh"
      When Paul loads the agent from the folder "agents/hr/support-rh" in the factory
      Then the workspace of the agent "support-rh" holds the file "support-rh.yaml"

    Scenario: A folder whose name cannot name an agent is refused
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/Support RH"
      When Paul loads the agent from the folder "agents/Support RH" in the factory
      Then Paul sees why the agent is not loaded
      And the factory does not show the agent "support-rh"

  Rule: The factory loads the default branch of the repository, unless Paul chose another

    Scenario: Paul chose no branch
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh"
      And the need of the agent "support-rh" mentions "RTT" only in the branch "rtt" of the repository "agents-backup"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then the need of the agent "support-rh" does not mention "RTT"

    Scenario: Paul chose the branch "rtt"
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh"
      And the need of the agent "support-rh" mentions "RTT" only in the branch "rtt" of the repository "agents-backup"
      When Paul loads the agent from the folder "support-rh" of the branch "rtt" in the factory
      Then the need of the agent "support-rh" mentions "RTT"

    Scenario: The repository has no such branch
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh"
      When Paul loads the agent from the folder "support-rh" of the branch "rtt" in the factory
      Then Paul sees why the agent is not loaded
      And the factory does not show the agent "support-rh"

  Rule: The factory copies the files as they are

    Scenario: The need, the definition and the skill arrive unchanged
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh" with its need and the skill "maternity-leave"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then the workspace of the agent "support-rh" holds the file "need.md"
      And the workspace of the agent "support-rh" holds the file "support-rh.yaml"
      And the agent "support-rh" has the skill "maternity-leave"
      And every file of the agent "support-rh" is the one of the repository "agents-backup"

    Scenario: A skill arrives with its script
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh" whose skill "maternity-leave" has the script "leave-dates.sh"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then the workspace of the agent "support-rh" holds the file ".agents/skills/maternity-leave/leave-dates.sh"

    @todo @ADR-26
    Scenario: A loaded script is a program
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh" whose skill "maternity-leave" has the script "leave-dates.sh"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then the file ".agents/skills/maternity-leave/leave-dates.sh" of the agent "support-rh" is a program for whoever runs it

  Rule: A file that is not text is left out, and Paul is told

    Scenario: The folder of the HR support agent holds an image
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh"
      And the repository "agents-backup" holds the image "support-rh/logo.png"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then the agent "support-rh" is a draft
      And the workspace of the agent "support-rh" does not hold the file "logo.png"
      And Paul sees that the file "logo.png" is left out

  Rule: A loaded agent holds 1 MB at most

    Scenario: The folder of the HR support agent holds more than 1 MB
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh" with files of more than 1 MB in all
      When Paul loads the agent from the folder "support-rh" in the factory
      Then Paul sees that a loaded agent holds 1 MB at most
      And the factory does not show the agent "support-rh"

  @ADR-3 @ADR-4 @ADR-5
  Rule: A loaded agent is checked like any other, then kept as a draft

    Scenario: An agent that uses a tool of the HR team is a draft
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh" that uses the tool "Leave balances"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then the agent "support-rh" is a draft

    Scenario: An agent that uses a tool of another team is refused
      Given the repository "agents-backup" holds the agent "suivi-paie" in the folder "suivi-paie" that uses the tool "Payroll data"
      When Paul loads the agent from the folder "suivi-paie" in the factory
      Then Paul sees that his team may not use the tool "Payroll data"

    Scenario: A folder without a definition is refused
      Given the repository "agents-backup" holds the folder "support-rh" with a need and no definition
      When Paul loads the agent from the folder "support-rh" in the factory
      Then Paul sees why the agent is not loaded

  @ADR-20
  Rule: A refused agent leaves nothing in the factory

    Scenario: The refused payroll agent does not appear in the factory
      Given the repository "agents-backup" holds the agent "suivi-paie" in the folder "suivi-paie" that uses the tool "Payroll data"
      When Paul loads the agent from the folder "suivi-paie" in the factory
      Then the factory does not show the agent "suivi-paie"

    Scenario: The folder without a definition leaves no agent
      Given the repository "agents-backup" holds the folder "support-rh" with a need and no definition
      When Paul loads the agent from the folder "support-rh" in the factory
      Then the factory does not show the agent "support-rh"

  Rule: Loading never replaces an agent of the factory

    Scenario: The factory already has an HR support agent
      Given the agent "support-rh" is ready
      And the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh" with its need and the skill "maternity-leave"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then Paul sees why the agent is not loaded
      And the agent "support-rh" has no skill

  Rule: Paul learns why his agent is not loaded

    Scenario: The repository does not respond
      Given the repository "agents-backup" does not respond
      When Paul loads the agent from the folder "support-rh" in the factory
      Then Paul sees why the agent is not loaded
      And the factory does not show the agent "support-rh"

    Scenario: The repository refuses the access the platform administrator entered
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh"
      And the repository "agents-backup" refuses the access the platform administrator entered
      When Paul loads the agent from the folder "support-rh" in the factory
      Then Paul sees why the agent is not loaded
      And the factory does not show the agent "support-rh"

  Rule: Paul never sees the access to a repository

    Scenario: Paul loads the HR support agent
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh"
      When Paul loads the agent from the folder "support-rh" in the factory
      Then nothing the factory shows holds the access of the repository "agents-backup"

  Rule: The loaded agent no longer depends on the repository

    Scenario: The need changes in the repository after the loading
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "support-rh"
      And Paul has loaded the agent from the folder "support-rh" in the factory
      When "RTT" is added to the need of the agent "support-rh" in the repository "agents-backup"
      Then the need of the agent "support-rh" does not mention "RTT"
