// The mock keeps no state: the conversation position is read from each request alone.

type ContentBlock = { type?: unknown };
type Message = { role?: unknown; content?: unknown };
export type MessagesRequest = { model?: unknown; messages?: unknown; tools?: unknown };

export type Position = { turn: number; step: number };

export const hasTools = (request: MessagesRequest): boolean => Array.isArray(request.tools) && request.tools.length > 0;

// turn: index of Paul's last message; step: number of LLM replies already given since that message.
export function positionOf(request: MessagesRequest): Position {
    const messages: Message[] = Array.isArray(request.messages) ? request.messages : [];
    const fromPaul = messages.map((message, index) => (isFromPaul(message) ? index : -1)).filter(index => index >= 0);
    const last = fromPaul.at(-1) ?? -1;
    const step = messages.slice(last + 1).filter(message => message.role === 'assistant').length;
    return { turn: Math.max(fromPaul.length - 1, 0), step };
}

// A user message carrying only tool results comes from Docker Agent, not from Paul.
function isFromPaul(message: Message): boolean {
    if (message.role !== 'user') return false;
    if (typeof message.content === 'string') return true;
    const blocks: ContentBlock[] = Array.isArray(message.content) ? message.content : [];
    return blocks.some(block => block.type === 'text');
}

type ToolResultBlock = { type?: unknown; content?: unknown };

// The text of the tool results in the last message, the one Docker Agent sends back after a tool call.
export function lastToolResultOf(request: MessagesRequest): string {
    return toolResultsOf(request).at(-1) ?? '';
}

/** The text of the tool results of each message, empty for a message that carries none. */
export function toolResultsOf(request: MessagesRequest): string[] {
    const messages: Message[] = Array.isArray(request.messages) ? request.messages : [];
    return messages.map(message => toolResultIn(message));
}

function toolResultIn({ content }: Message): string {
    const blocks: ToolResultBlock[] = Array.isArray(content) ? content : [];
    return blocks
        .filter(block => block.type === 'tool_result')
        .map(block => textOf(block.content))
        .join('\n');
}

function textOf(content: unknown): string {
    if (typeof content === 'string') return content;
    const parts: { text?: unknown }[] = Array.isArray(content) ? content : [];
    return parts.flatMap(part => (typeof part.text === 'string' ? [part.text] : [])).join('\n');
}
