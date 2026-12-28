@ADR-17
Feature: Publish the skills
  The skills go with the definition of the agent: the deployer gets both when Paul publishes it. A skill changed
  later reaches his colleagues only with the next publication.

  Rule: The skills are published with the agent

    Scenario: Paul publishes the HR support agent with its skill
      Given the HR support agent is ready and has the skill "maternity-leave"
      When Paul asks the assistant to publish the agent
      Then the deployer gets the skill "maternity-leave" with the definition of the agent "support-rh"

    Scenario: A changed skill waits for the next publication
      Given the HR support agent is published with the skill "maternity-leave"
      When the assistant changes the skill "maternity-leave" of the agent "support-rh"
      Then the deployer still runs the previous version of the agent "support-rh"
