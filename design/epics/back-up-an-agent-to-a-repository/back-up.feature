@ADR-25 @ADR-23
Feature: Back up an agent
  Paul backs up an agent from its page in the factory. He confirms where it goes; the factory copies the workspace as
  it is to a branch of a repository a platform administrator configured and opens a pull request, which Paul opens; or he reads why
  nothing was copied.

  Background:
    Given the validated MCP servers are "rh-documents" and "calendrier-equipe"
    And a platform administrator has configured the repository "agents-backup" for the backups
    And Paul is signed in to the factory

  @ADR-16
  Rule: A platform administrator configures the repositories of the backups

    Scenario: A platform administrator configures a second repository
      Given the HR support agent is ready
      When a platform administrator configures the repository "hr-agents" for the backups
      Then the factory offers Paul the repositories "agents-backup" and "hr-agents" to back up the agent "support-rh"

    Scenario: A platform administrator withdraws a repository
      Given a platform administrator has configured the repository "hr-agents" for the backups
      And the HR support agent is ready
      When a platform administrator withdraws the repository "hr-agents" of the backups
      Then the factory does not offer Paul the repository "hr-agents" to back up the agent "support-rh"

    Scenario: Paul cannot configure a repository
      When Paul configures the repository "paul-agents" for the backups
      Then Paul is told that only a platform administrator configures a repository

    Scenario: Jean, of the IT, cannot configure a repository
      When Jean configures the repository "it-agents" for the backups
      Then Jean is told that only a platform administrator configures a repository

  Rule: The factory offers the backup only when a repository is configured

    @e2e
    Scenario: No repository is configured
      Given a platform administrator has configured no repository for the backups
      And the HR support agent is ready
      When Paul opens the agent "support-rh" in the factory
      Then the factory does not offer to back up the agent "support-rh"

    Scenario: A backup asked without a configured repository is refused
      Given a platform administrator has configured no repository for the backups
      And the HR support agent is ready
      When Paul backs up the agent "support-rh" in the factory
      Then Paul sees why the agent is not backed up

    Scenario: A repository is configured
      Given the HR support agent is ready
      When Paul opens the agent "support-rh" in the factory
      Then the factory offers to back up the agent "support-rh"

  Rule: Paul chooses the repository among those configured

    @e2e
    Scenario: Paul backs up the HR support agent to the repository of the HR team
      Given a platform administrator has configured the repository "hr-agents" for the backups
      And the HR support agent is ready
      When Paul backs up the agent "support-rh" to the repository "hr-agents" in the factory
      Then the repository "hr-agents" holds the backup of the agent "support-rh"
      And the repository "agents-backup" holds no backup of the agent "support-rh"

    Scenario: A repository nobody configured is refused
      Given the HR support agent is ready
      When Paul backs up the agent "support-rh" to the repository "paul-agents" in the factory
      Then Paul sees why the agent is not backed up

  Rule: Paul confirms where the backup goes before anything is copied

    @e2e
    Scenario: The factory shows Paul where the HR support agent goes
      Given the HR support agent is ready
      When Paul asks to back up the agent "support-rh" in the factory
      Then the factory asks Paul to confirm the repository "agents-backup", the folder "support-rh" and the branch "backup/support-rh"
      And the repository "agents-backup" holds no backup of the agent "support-rh"

    @e2e
    Scenario: Paul gives up
      Given the HR support agent is ready
      And Paul has asked to back up the agent "support-rh" in the factory
      When Paul does not confirm the backup
      Then the repository "agents-backup" holds no backup of the agent "support-rh"

  Rule: The factory proposes a folder named after the agent, which Paul may change

    Scenario: Paul keeps the proposed folder
      Given the HR support agent is ready
      When Paul backs up the agent "support-rh" in the factory
      Then the backup of the agent "support-rh" holds the file "support-rh/support-rh.yaml"

    @e2e
    Scenario: Paul gives another folder
      Given the HR support agent is ready
      When Paul backs up the agent "support-rh" to the folder "agents/hr/support-rh" in the factory
      Then the backup of the agent "support-rh" holds the file "agents/hr/support-rh/support-rh.yaml"
      And the backup of the agent "support-rh" does not hold the file "support-rh/support-rh.yaml"

    Scenario: A folder outside the repository is refused
      Given the HR support agent is ready
      When Paul backs up the agent "support-rh" to the folder "../support-rh" in the factory
      Then Paul sees why the agent is not backed up

    Scenario: A folder beside a YAML file that defines no agent is accepted
      Given the HR support agent is ready
      And the repository "agents-backup" holds the catalog "agents/catalog-info.yaml", which defines no agent
      When Paul backs up the agent "support-rh" to the folder "agents/support-rh" in the factory
      Then the backup of the agent "support-rh" holds the file "agents/support-rh/support-rh.yaml"

    Scenario: The folder of another agent is refused
      Given the HR support agent is ready
      And the repository "agents-backup" holds the agent "notes-de-frais" in the folder "notes-de-frais"
      When Paul backs up the agent "support-rh" to the folder "notes-de-frais" in the factory
      Then Paul sees why the agent is not backed up
      And the backup of the agent "notes-de-frais" holds no file of the agent "support-rh"

  Rule: An agent the repository already holds is backed up to its folder

    @e2e
    Scenario: The repository holds the HR support agent, which the factory never backed up
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/hr/support-rh"
      And the HR support agent is ready
      When Paul asks to back up the agent "support-rh" in the factory
      Then the factory asks Paul to confirm the repository "agents-backup", the folder "agents/hr/support-rh" and the branch "backup/support-rh"
      And the factory does not offer to change the folder

    Scenario: The backup replaces the files the repository held
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/hr/support-rh"
      And the HR support agent is ready
      When Paul backs up the agent "support-rh" in the factory
      Then every file of the backup of the agent "support-rh" is the one of the factory
      And the backup of the agent "support-rh" holds the file "agents/hr/support-rh/support-rh.yaml"
      And the backup of the agent "support-rh" does not hold the file "support-rh/support-rh.yaml"

    Scenario: The previous backup is not merged yet
      Given the HR support agent is ready
      And Paul has backed up the agent "support-rh" to the folder "agents/hr/support-rh" in the factory
      When Paul asks to back up the agent "support-rh" in the factory
      Then the factory asks Paul to confirm the repository "agents-backup", the folder "agents/hr/support-rh" and the branch "backup/support-rh"

    Scenario: An agent Paul is still describing goes to the same folder, its pull request merged and its branch deleted
      Given the assistant has started the agent "conges-paie"
      And the assistant has written the file "need.md" of the agent "conges-paie"
      And Paul has backed up the agent "conges-paie" to the folder "agents/hr/conges-paie" in the factory
      And the pull request of the backup of the agent "conges-paie" has been merged and its branch deleted
      And the assistant has written the file "notes.md" of the agent "conges-paie"
      When Paul backs up the agent "conges-paie" in the factory
      Then the backup of the agent "conges-paie" holds the file "agents/hr/conges-paie/notes.md"

    Scenario: Another folder is refused for an agent the repository holds
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/hr/support-rh"
      And the HR support agent is ready
      When Paul backs up the agent "support-rh" to the folder "support-rh" in the factory
      Then Paul sees why the agent is not backed up

    Scenario: A repository that does not hold the agent gets a proposed folder
      Given a platform administrator has configured the repository "hr-agents" for the backups
      And the repository "agents-backup" holds the agent "support-rh" in the folder "agents/hr/support-rh"
      And the HR support agent is ready
      When Paul backs up the agent "support-rh" to the repository "hr-agents" in the factory
      Then the repository "hr-agents" holds the backup of the agent "support-rh"
      And the backup of the agent "support-rh" holds the file "support-rh/support-rh.yaml"

  @ADR-5
  Rule: Paul backs up an agent from the factory, whatever its state

    @e2e
    Scenario: Paul backs up the published HR support agent
      Given the HR support agent is published
      When Paul backs up the agent "support-rh" in the factory
      Then the backup of the agent "support-rh" holds the file "support-rh/support-rh.yaml"
      And the factory gives Paul a link to the pull request of the backup of the agent "support-rh"

    Scenario: Paul backs up an agent he is still describing
      Given the assistant has started the agent "conges-paie"
      And the assistant has written the file "need.md" of the agent "conges-paie"
      When Paul backs up the agent "conges-paie" in the factory
      Then the backup of the agent "conges-paie" holds the file "conges-paie/need.md"

  Rule: The backup holds the files of the workspace as they are

    Scenario: The need, the definition and the skill are in the backup, unchanged
      Given the HR support agent is ready and has the skill "maternity-leave"
      And the assistant has written the file "need.md" of the agent "support-rh"
      When Paul backs up the agent "support-rh" in the factory
      Then the backup of the agent "support-rh" holds the file "support-rh/need.md"
      And the backup of the agent "support-rh" holds the file "support-rh/support-rh.yaml"
      And the backup of the agent "support-rh" holds the file "support-rh/.agents/skills/maternity-leave/SKILL.md"
      And every file of the backup of the agent "support-rh" is the one of the factory

    @todo @ADR-26
    Scenario: A script of the agent is a program in the repository
      Given the HR support agent is ready
      And the assistant has written the script "scripts/leave-dates.sh" of the agent "support-rh"
      When Paul backs up the agent "support-rh" in the factory
      Then the file "support-rh/scripts/leave-dates.sh" of the backup of the agent "support-rh" is a program

    Scenario: A file of the repository that is not text stays in the folder of the agent
      Given the repository "agents-backup" holds the agent "support-rh" in the folder "agents/hr/support-rh"
      And the repository "agents-backup" holds the image "agents/hr/support-rh/logo.png"
      And the HR support agent is ready
      When Paul backs up the agent "support-rh" in the factory
      Then the backup of the agent "support-rh" holds the file "agents/hr/support-rh/logo.png"
      And the backup of the agent "support-rh" does not hold the file "agents/hr/support-rh/former-notes.md"

    Scenario: The other agents are not in the backup
      Given the HR support agent is ready
      And the agent "notes-de-frais" is ready
      When Paul backs up the agent "support-rh" in the factory
      Then the backup of the agent "support-rh" holds no file of the agent "notes-de-frais"

  Rule: A backup arrives on a branch of its own, with a pull request Paul can open

    Scenario: The backup of the HR support agent is on its branch, with its pull request
      Given the HR support agent is ready
      When Paul backs up the agent "support-rh" in the factory
      Then the repository "agents-backup" holds the agent "support-rh" on the branch "backup/support-rh"
      And the default branch of the repository "agents-backup" does not hold the agent "support-rh"
      And the factory gives Paul a link to the pull request of the backup of the agent "support-rh"

  Rule: A new backup of an agent replaces the previous one on the same branch

    Scenario: Paul backs up again after the assistant added a file
      Given the HR support agent is ready
      And Paul has backed up the agent "support-rh" in the factory
      And the assistant has written the file "notes.md" of the agent "support-rh"
      When Paul backs up the agent "support-rh" in the factory
      Then the backup of the agent "support-rh" holds the file "support-rh/notes.md"
      And the repository "agents-backup" has one pull request for the agent "support-rh"

    Scenario: Nothing changed since the last backup
      Given the HR support agent is ready
      And Paul has backed up the agent "support-rh" in the factory
      When Paul backs up the agent "support-rh" in the factory
      Then Paul sees that the backup of the agent "support-rh" is up to date
      And the repository "agents-backup" has one pull request for the agent "support-rh"

    Scenario: Paul backs up again after the pull request was merged
      Given the HR support agent is ready
      And Paul has backed up the agent "support-rh" in the factory
      And the pull request of the backup of the agent "support-rh" has been merged
      And the assistant has written the file "notes.md" of the agent "support-rh"
      When Paul backs up the agent "support-rh" in the factory
      Then the factory gives Paul a link to a new pull request of the backup of the agent "support-rh"

  @ADR-5
  Rule: Backing up never changes the agent in the factory

    Scenario: The published HR support agent stays published
      Given the HR support agent is published
      When Paul backs up the agent "support-rh" in the factory
      Then the factory shows the agent "support-rh" in the state "Published"
      And the chat offers the agent "support-rh"

  Rule: Paul learns why his agent is not backed up

    Scenario: The repository does not respond
      Given the HR support agent is published
      And the repository "agents-backup" does not respond
      When Paul backs up the agent "support-rh" in the factory
      Then Paul sees why the agent is not backed up
      And the factory shows the agent "support-rh" in the state "Published"

    Scenario: The repository refuses the access the platform administrator entered
      Given the HR support agent is ready
      And the repository "agents-backup" refuses the access the platform administrator entered
      When Paul backs up the agent "support-rh" in the factory
      Then Paul sees why the agent is not backed up
      And the repository "agents-backup" has no pull request for the agent "support-rh"

    Scenario: The repository was given another address since its access was entered
      Given the HR support agent is ready
      And a platform administrator has given the repository "agents-backup" the address of "other-agents", without entering its access again
      When Paul backs up the agent "support-rh" in the factory
      Then Paul sees why the agent is not backed up
      And the repository "other-agents" holds no backup of the agent "support-rh"

    Scenario: The agent has no file yet
      Given the assistant has started the agent "conges-paie"
      When Paul backs up the agent "conges-paie" in the factory
      Then Paul sees why the agent is not backed up

  Rule: Paul never sees the access to a repository

    Scenario: Paul backs up the HR support agent
      Given the HR support agent is ready
      When Paul backs up the agent "support-rh" in the factory
      Then nothing the factory shows holds the access of the repository "agents-backup"
