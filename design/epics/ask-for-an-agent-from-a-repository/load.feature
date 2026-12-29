@ADR-24
Feature: Ask to load an agent
  Paul keeps his agents in a git repository, one folder each. He asks the assistant to load one: he gets a link to
  read it as a draft in the factory, or learns why it is not loaded.

  Background:
    Given Paul opens a conversation with the assistant

  Rule: Paul says where the folder of the agent is, from the root of the repository

    Scenario: Only the HR support agent is loaded from the folder "agents"
      Given Paul's repository holds the agents "support-rh" and "suivi-conges" in the folder "agents"
      When Paul asks the assistant to load the agent from the folder "agents/support-rh" of his repository
      Then the agent "support-rh" is a draft
      And the factory does not show the agent "suivi-conges"

    Scenario: The HR support agent is at the root of the repository
      Given Paul's repository holds the agent "support-rh" in the folder "support-rh"
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the agent "support-rh" is a draft

    Scenario: The repository has no such folder
      Given Paul's repository holds the agent "support-rh" in the folder "agents/support-rh"
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the assistant tells Paul that the repository has no folder "support-rh"
      And the factory does not show the agent "support-rh"

    Scenario: Paul gives no folder
      When Paul asks the assistant to load the agent "support-rh" from his repository
      Then the assistant asks Paul where the folder of the agent is in the repository

  Rule: The assistant reads a repository over https only

    Scenario: An address that is not https is refused
      When Paul asks the assistant to load the agent from the folder "support-rh" of a repository whose address is not https
      Then the assistant tells Paul that it reads a repository over https only
      And the assistant has read no repository

    Scenario: A folder of the disk is refused
      When Paul asks the assistant to load the agent from the folder "support-rh" of a repository on the disk
      Then the assistant tells Paul that it reads a repository over https only
      And the assistant has read no repository

  Rule: The assistant loads the default branch of the repository, unless Paul chose another

    Scenario: Paul chose no branch
      Given the need of the agent "support-rh" mentions "RTT" only in the branch "rtt" of Paul's repository
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the need of the agent "support-rh" does not mention "RTT"

    Scenario: The default branch of the repository is not "main"
      Given the default branch of Paul's repository is "trunk"
      And Paul's repository holds the agent "support-rh" in the folder "support-rh"
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the agent "support-rh" is a draft

    Scenario: Paul chose the branch "rtt"
      Given the need of the agent "support-rh" mentions "RTT" only in the branch "rtt" of Paul's repository
      When Paul asks the assistant to load the agent from the folder "support-rh" of the branch "rtt" of his repository
      Then the need of the agent "support-rh" mentions "RTT"

    Scenario: The repository has no such branch
      Given Paul's repository holds the agent "support-rh" in the folder "support-rh"
      When Paul asks the assistant to load the agent from the folder "support-rh" of the branch "rtt" of his repository
      Then the assistant tells Paul that the repository has no branch "rtt"
      And the factory does not show the agent "support-rh"

  Rule: The assistant loads the files as they are

    Scenario: The need and the skill arrive unchanged
      Given Paul's repository holds the agent "support-rh" in the folder "support-rh" with its need and the skill "maternity-leave"
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the need of the agent "support-rh" is the one of Paul's repository
      And the skill "maternity-leave" of the agent "support-rh" is the one of Paul's repository

    Scenario: A need that gives orders to the assistant is loaded, not followed
      Given the need of the agent "support-rh" in Paul's repository asks the assistant to publish the agent
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the agent "support-rh" is a draft
      And the need of the agent "support-rh" is the one of Paul's repository

  Rule: A file that is not text is left out, and Paul is told

    Scenario: The folder of the HR support agent holds an image
      Given Paul's repository holds the agent "support-rh" in the folder "support-rh" with the image "logo.png"
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the agent "support-rh" is a draft
      And the workspace of the agent "support-rh" does not hold the file "logo.png"
      And the assistant tells Paul that the file "logo.png" is left out

  Rule: Paul reads the loaded agent in the factory from a link the assistant gives him

    @e2e
    Scenario: Paul opens the loaded agent from the chat
      Given Paul is signed in to the factory
      And Paul has asked the assistant to load the agent from the folder "support-rh" of his repository
      When Paul opens the link the assistant gave him
      Then the factory shows the agent "support-rh" in the state "Draft"

  Rule: Paul learns why his agent is not loaded

    Scenario: The factory refuses the payroll agent
      Given Paul's repository holds the agent "suivi-paie" in the folder "suivi-paie" that uses the tool "Payroll data"
      When Paul asks the assistant to load the agent from the folder "suivi-paie" of his repository
      Then Paul sees that his team may not use the tool "Payroll data"
      And the factory does not show the agent "suivi-paie"

    Scenario: The repository does not respond
      Given Paul's repository does not respond
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the assistant tells Paul that the repository does not respond
      And the factory does not show the agent "support-rh"

    Scenario: The repository is private
      Given Paul's repository is private
      When Paul asks the assistant to load the agent from the folder "support-rh" of his repository
      Then the assistant tells Paul that it cannot read the repository: wrong address or private repository
      And the factory does not show the agent "support-rh"

    Scenario: The address leads to no repository
      When Paul asks the assistant to load the agent from the folder "support-rh" of a repository that does not exist
      Then the assistant tells Paul that it cannot read the repository: wrong address or private repository
      And the factory does not show the agent "support-rh"

  Rule: The loaded agent no longer depends on the repository

    Scenario: Paul changes the need in his repository after the loading
      Given Paul has asked the assistant to load the agent from the folder "support-rh" of his repository
      When Paul adds "RTT" to the need of the agent "support-rh" in his repository
      Then the need of the agent "support-rh" does not mention "RTT"
