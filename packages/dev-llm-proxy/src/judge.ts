// The judge of Docker Agent's eval asks whether the agent's response meets one criterion, with the verdict as a JSON
// object of the requested schema. The factory writes each criterion with the expected text quoted: the verdict is pass
// when the response holds that text. A criterion without quoted text is eval's own check that the judge works, which
// expects a pass.
import type { MessagesRequest } from './messages-request.ts';

const RESPONSE = /<response>\n([\s\S]*?)\n<\/response>/;
const CRITERION = /<criteria>\n([\s\S]*?)\n<\/criteria>/;
const QUOTED = /"(?:[^"\\]|\\.)*"/;

export const isJudgeRequest = (request: MessagesRequest & { output_config?: unknown }): boolean => request.output_config !== undefined;

export function verdictOf(request: MessagesRequest): string {
    const prompt = promptOf(request);
    const response = RESPONSE.exec(prompt)?.[1] ?? '';
    const quoted = QUOTED.exec(CRITERION.exec(prompt)?.[1] ?? '')?.[0];
    if (quoted === undefined || response.includes(JSON.parse(quoted) as string)) {
        return JSON.stringify({ result: 'pass', reason: 'The response meets the criterion.' });
    }
    return JSON.stringify({ result: 'fail', reason: `The answer does not say ${quoted}: it says "${response}".` });
}

function promptOf(request: MessagesRequest): string {
    const messages: { content?: unknown }[] = Array.isArray(request.messages) ? request.messages : [];
    const content = messages[0]?.content;
    if (typeof content === 'string') return content;
    const blocks: { text?: unknown }[] = Array.isArray(content) ? content : [];
    return blocks.flatMap(block => (typeof block.text === 'string' ? [block.text] : [])).join('\n');
}
