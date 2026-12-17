/** The agent is read from the address, /agents/<name>: Paul can share the link. */
export const agentOf = (location: Location): string => decodeURIComponent(location.pathname.split('/')[2] ?? '');
