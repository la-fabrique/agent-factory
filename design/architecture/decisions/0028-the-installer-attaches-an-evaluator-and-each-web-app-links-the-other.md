---
status: accepted
date: 2026-12-17
elements: [factoryUi, restApi, agentEvaluations, agentEvaluator]
supersedes: []
superseded-by: null
---
# 0028. The installer attaches an evaluator, and each web app links the other

## Context

The evaluator is optional and the factory never calls it
([ADR 27](0027-an-optional-evaluator-keeps-the-examples-and-gives-the-factory-its-result.md)). The factory must still
know whether one is installed: with one, a failing result blocks an agent from being ready; without one, nothing
about evaluation may show. Paul must also go from the factory's screens to the evaluator's and back. And the
evaluator lists the agents the factory gives it: which ones a person sees decides what both show.

## Options considered

- **The factory is given the evaluator's address**: it knows one is installed and can link to it; but the factory then
  knows the evaluator, which ADR 27 rules out.
- **The factory infers an evaluator from the results it receives**: nothing to configure; but before the first result,
  the factory cannot tell an evaluator not used yet from none, and a missing result would not block anything.
- **The installer declares whether an evaluator is attached, and each web app is given the other's address**: the
  factory knows only a yes or no, never where the evaluator is; but two settings to keep consistent.

## Decision

Whoever installs the factory declares whether an evaluator is attached (`EVALUATION_REQUIRED`), without its address.
Without one, factory-api refuses any result and the last result of an agent, and says so in its settings; factory-ui
then shows nothing of the evaluation, and no draft is asked to be checked on its examples. With one, factory-ui keeps
its page of an agent's last result.

Each web app is given, in its own configuration, the address of the other's screens: factory-ui the evaluator's,
evaluator-ui the factory's. It reads it at start, beside its page (`/config.json`), and shows the link in its menu,
and factory-ui on the page of the last result. Empty, no link.

```
installer ──EVALUATION_REQUIRED=true──▶ factory-api ──settings: evaluation──▶ factory-ui
installer ──EVALUATOR_UI_URL──────────▶ factory-ui   ──link──▶ evaluator-ui
installer ──FACTORY_UI_URL────────────▶ evaluator-ui ──link──▶ factory-ui
```

Any agent creator (`agent-editor`) sees every agent, in the factory and in the evaluator, whatever their team: teams
still decide which company tools an agent may use and to whom the chat offers a published agent.

## Consequences

- factory-api never holds an address of the evaluator; the link to it lives in factory-ui only.
- What the factory offers evaluators, with or without one attached, is written in
  [factory-for-evaluators.openapi.yaml](../contracts/factory-for-evaluators.openapi.yaml).
- Attaching an evaluator to a running factory is a change of its settings, and of factory-ui's for the link.
- A factory declared with an evaluator but whose evaluator is absent blocks no agent until a failing result comes;
  the installer keeps the two consistent.
- The evaluator shows every agent the factory shows, and keeps the examples of each by uid, whoever created it.
