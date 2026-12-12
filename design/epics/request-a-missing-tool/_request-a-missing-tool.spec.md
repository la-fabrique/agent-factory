---
name: Request a missing tool
status: in progress
milestone: B3
priority: 7
adr: [2, 3]
packages: [builder-assistant, factory-api]
---

# Request a missing tool

## Goal

Paul, agent creator, needs a tool the company has not validated, such as payroll data for the HR support agent.
Instead of stopping at "not validated", the assistant writes with him a tool request, saying what the tool must do,
and sends it to the factory. Someone can then build the tool, and Paul's agent waits for it instead of being
abandoned. The assistant offers it at the tools step, once Paul has agreed with the need.

## Out of scope

- Following the request, changing its description or its state: epic "Follow the tool requests".
- The agent waiting for the tool, and what it can no longer do meanwhile: epic "Wait for a requested tool".
- Building the tool and plugging it to its real MCP endpoint: work done outside the platform.
- Validating the tool: the company does it in its own lists (vision).

## Business rules

- The assistant offers a tool request when no validated MCP server serves the need
- The request is sent to the factory only once Paul agrees
- The request says what the tool must do and which agent needs it
- A tool already requested is not requested twice
- A request never reveals a tool the creator's team does not have
