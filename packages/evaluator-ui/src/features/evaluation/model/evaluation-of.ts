/** The agent and the evaluation are read from the address, /agents/<name>/evaluations/<id>. */
export function evaluationOf(location: Location): { agent: string; id: string } {
    const [, , agent = '', , id = ''] = location.pathname.split('/');
    return { agent: decodeURIComponent(agent), id: decodeURIComponent(id) };
}
