@ADR-20
Feature: Open another app
  From the menu of the factory, a person goes to the other apps the company installed beside it, such as
  the tool that monitors the agents. Each person sees the apps meant for their groups.

  Rule: The factory leads to the company's other apps, each shown to the groups it is meant for

    @e2e
    Scenario: Paul opens the intranet from the factory
      Given Paul is signed in to the factory
      When Paul opens the app "Intranet" from the factory
      Then Paul arrives in the app "Intranet"

    Scenario: Alice, of the IT, sees the monitoring of the agents
      When Alice is signed in to the factory
      Then the factory offers to open the app "Agent monitoring"

    @e2e
    Scenario: Jean, of the IT, who does not create agents, sees the monitoring of the agents
      When Jean is signed in to the factory
      Then the factory offers to open the app "Agent monitoring"
      And the factory keeps the pages of the agent creators from Jean

    @e2e
    Scenario: Paul, who is not of the IT, does not see the monitoring of the agents
      Given Paul is signed in to the factory
      When Paul browses the agents in the factory
      Then the factory does not offer to open the app "Agent monitoring"

    Scenario: The company gives no other app
      Given the company gives the factory no other app
      When Paul is signed in to the factory
      Then the factory offers to open no other app

  Rule: The factory names the company's other apps in the person's language

    @e2e
    Scenario: Paul reads the name of the intranet in French
      Given the factory speaks French to Paul
      When Paul is signed in to the factory
      Then the factory names the app "Intranet" "Portail interne"

    @e2e
    Scenario: Paul reads the usual name of the intranet, which the company did not translate into English
      Given the factory speaks English to Paul
      When Paul is signed in to the factory
      Then the factory names the app "Intranet" "Intranet"

    @e2e
    Scenario: Jean reads the usual name of an app the company did not translate into French
      Given the factory speaks French to Jean
      When Jean is signed in to the factory
      Then the factory names the app "Agent monitoring" "Agent monitoring"

    @e2e
    Scenario: The company replaces one text of the factory's menu
      Given the factory speaks French to Paul
      When Paul is signed in to the factory
      Then the menu of the factory gathers the other apps under "Nos applications"
      And the menu of the factory keeps its own text "Navigation"
