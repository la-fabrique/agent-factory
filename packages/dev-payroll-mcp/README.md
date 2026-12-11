# dev-payroll-mcp

Simulated payroll software, for tests and development only: an MCP server (Streamable HTTP, JSON answers) that the
company tools "Leave balances" and "Payroll data" reach at `http://payroll.dev.internal/mcp`.

Mock-only routes, outside MCP: `GET /health`, `GET /calls` (the tool calls received, each with the `Authorization`
header it carried) and `DELETE /calls`.
