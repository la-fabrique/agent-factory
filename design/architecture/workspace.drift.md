# C4 drift — containers of factory-api, factory-ui and agent-registry

Date: 2026-12-11. Scope: Factory web app, Factory API and its components, Agent registry.

## Differs
- IT → Agent registry: the registry has no `CompanyTool` kind, company tools are declared as `MCPServer` resources without teams; the model says `CompanyTool` files
- Company tools access → Agent registry: the code reads `MCPServer` resources; the model says `CompanyTool` resources
- Tool requests → Agent registry: the code applies and reads `MCPServer` resources; the model says `CompanyTool` resources
- Factory REST API → Company tools access: the code gives every validated MCP server; the model says the company tools of the creator's teams
- Assistant MCP tools → Company tools access: the code gives every validated MCP server; the model says the company tools of the creator's teams
- Definition check → Company tools access: the code checks only `mcp` toolsets, by the URL of a validated MCP server; the model says the company tool of each toolset that carries access

## To do
- Publication → Vault (HTTP/JSON, KV API)
