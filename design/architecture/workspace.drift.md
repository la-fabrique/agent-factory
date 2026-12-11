# C4 drift — whole model

Date: 2026-12-11. Scope: every element of `workspace.json` and of the files it includes.

## Unmodelled
- Landing site (static site deployed to GitHub Pages)

## Differs
- Produced agent → Company tool systems: the code lets a definition reach a company system only as a remote MCP server by its URL, with no access given; the model says MCP or HTTP, through company tools
- Docker deployer → Vault: the code only writes and deletes the agent token; the model also has it read the access of the agent's company tools
- IT → Agent registry: the registry has no `CompanyTool` kind, company tools are declared as `MCPServer` resources without teams; the model says `CompanyTool` files
- Company tools access → Agent registry: the code reads `MCPServer` resources; the model says `CompanyTool` resources
- Tool requests → Agent registry: the code applies and reads `MCPServer` resources; the model says `CompanyTool` resources
- Factory REST API → Company tools access: the code gives every validated MCP server; the model says the company tools of the creator's teams
- Assistant MCP tools → Company tools access: the code gives every validated MCP server; the model says the company tools of the creator's teams
- Definition check → Company tools access: the code checks only `mcp` toolsets, by the URL of a validated MCP server; the model says the company tool of each toolset that carries access

## To do
- Publication → Vault (HTTP/JSON, KV API)

## Decisions
- 0004 A definition is checked before it is saved, one workspace per agent: the ADR accepts an `mcp` toolset by the URL of a validated MCP server, the model shows the check finding the company tool of each toolset that carries access, within the creator's teams
