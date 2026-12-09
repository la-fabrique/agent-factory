// The company's chat the factory leads to, as configured for the factory under test.
export const chatUrl = process.env.CHAT_URL ?? 'http://localhost:5175';

/** The chat page that opens a new conversation with the agent. */
export function chatLinkTo(agent: string, chat = chatUrl): string {
    const link = new URL(chat);
    link.searchParams.set('agent', agent);
    return link.href;
}
