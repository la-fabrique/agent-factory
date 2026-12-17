/** What the assistant is told by a tool of the factory or the evaluator: the text it reads, and the structured reply. */
export type ToolReply = { text: string; isError: boolean; content: Record<string, unknown> };

export type ToolResult = { structuredContent?: unknown; content?: { text?: string }[]; isError?: boolean };

/** Calls a tool as the assistant does: over streamable HTTP, with the person's token it relays. */
export async function callMcpTool(url: string, name: string, args: Record<string, string | string[]>, token: string): Promise<ToolResult> {
    const response = await fetch(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
    });
    if (response.status !== 200) throw new Error(`MCP tool: HTTP ${response.status} ${await response.text()}`);
    const body = (await response.json()) as { result?: ToolResult; error?: unknown };
    if (body.result === undefined) throw new Error(`MCP tool: unexpected reply ${JSON.stringify(body)}`);
    return body.result;
}

export function replyOf(result: ToolResult): ToolReply {
    return {
        text: (result.content ?? []).map(item => item.text ?? '').join('\n'),
        isError: result.isError === true,
        content: (result.structuredContent ?? {}) as Record<string, unknown>
    };
}
