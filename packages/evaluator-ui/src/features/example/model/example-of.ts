/** The agent and the example's question are read from the address, /agents/<name>/examples/<question>. */
export function exampleOf(location: Location): { agent: string; question: string } {
    const [, , agent = '', , question = ''] = location.pathname.split('/');
    return { agent: decodeURIComponent(agent), question: decodeURIComponent(question) };
}
