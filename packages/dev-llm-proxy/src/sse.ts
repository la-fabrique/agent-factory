import type { StreamedReply } from './scenarios.ts';

export function streamOf(reply: StreamedReply, id: string): string {
    const stopReason = 'tool' in reply ? 'tool_use' : 'end_turn';
    return [
        event('message_start', {
            message: { id: `msg_${id}`, type: 'message', role: 'assistant', model: 'claude-mock', content: [], usage: { input_tokens: 1, output_tokens: 0 } }
        }),
        ...contentBlock(reply, id),
        event('message_delta', { delta: { stop_reason: stopReason }, usage: { output_tokens: 1 } }),
        event('message_stop', {})
    ].join('');
}

function contentBlock(reply: StreamedReply, id: string): string[] {
    const [start, delta] =
        'tool' in reply
            ? [
                  { type: 'tool_use', id: `toolu_${id}`, name: reply.tool, input: {} },
                  { type: 'input_json_delta', partial_json: JSON.stringify(reply.input) }
              ]
            : [
                  { type: 'text', text: '' },
                  { type: 'text_delta', text: reply.text }
              ];
    return [
        event('content_block_start', { index: 0, content_block: start }),
        event('content_block_delta', { index: 0, delta }),
        event('content_block_stop', { index: 0 })
    ];
}

const event = (name: string, data: Record<string, unknown>): string => `event: ${name}\ndata: ${JSON.stringify({ type: name, ...data })}\n\n`;
