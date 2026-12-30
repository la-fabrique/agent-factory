/** The pages of one agent in the factory: its workspace and its evaluation. */
export const workspaceLinkOf = (name: string) => `/agents/${encodeURIComponent(name)}`;
export const evaluationLinkOf = (name: string) => `${workspaceLinkOf(name)}/evaluation`;
/** Where Paul chooses how to create an agent. Not under /agents/: an agent may be named anything there. */
export const NEW_AGENT_LINK = '/new-agent';
