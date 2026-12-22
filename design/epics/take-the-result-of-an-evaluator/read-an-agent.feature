Feature: Read an agent as an evaluator
  To help Paul prepare good examples, an evaluator reads what his agent is for, its definition and what its tools do.
  It only reads them, and always knows which agent they belong to.

  Rule: An evaluator reads what the agent is for, how it is built and what its tools do, without changing it

    Scenario: The evaluator reads the need and the definition of the HR support agent
      Given the agent "support-rh" is a draft
      And the assistant has written the file "need.md" of the agent "support-rh"
      When the evaluator reads the agent "support-rh" in the factory
      Then the evaluator gets the file "need.md" of the agent "support-rh"
      And the evaluator gets the file "support-rh.yaml" of the agent "support-rh"

    Scenario: The evaluator reads the need of an agent without a definition
      Given the assistant has started the agent "support-rh"
      And the assistant has written the file "need.md" of the agent "support-rh"
      When the evaluator reads the agent "support-rh" in the factory
      Then the evaluator gets the file "need.md" of the agent "support-rh"
      And the evaluator sees that the agent "support-rh" uses no tool

    Scenario: The evaluator reads what the tool of the leave agent does
      Given the agent "conges" is a draft that uses the tool "Leave balances"
      When the evaluator reads the agent "conges" in the factory
      Then the evaluator gets what the tool "Leave balances" does, without its access

    Scenario: The evaluator reads a file the agent does not have
      Given the assistant has started the agent "support-rh"
      When the evaluator reads the file "need.md" of the agent "support-rh" in the factory
      Then the evaluator is told that the agent has no such file

  Rule: An evaluator never mixes two agents that had the same name

    Scenario: The evaluator reads an agent Paul deleted
      Given the assistant has started the agent "support-rh"
      And Paul has deleted the agent "support-rh" in the factory
      When the evaluator reads the agent "support-rh" in the factory
      Then the evaluator is told that the factory no longer knows the agent "support-rh"

    Scenario: The evaluator reads a new agent under the name of the agent Paul deleted
      Given the assistant has started the agent "support-rh"
      And Paul has deleted the agent "support-rh" in the factory
      And the assistant has started the agent "support-rh"
      And the assistant has written the file "need.md" of the agent "support-rh"
      When the evaluator reads the agent "support-rh" in the factory
      Then the evaluator tells the agent "support-rh" apart from the deleted one
