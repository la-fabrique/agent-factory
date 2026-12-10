/** The pages of one agent in the factory: its workspace and its evaluation. */
export const workspaceLinkOf = (name: string) => `/agents/${encodeURIComponent(name)}`;
export const evaluationLinkOf = (name: string) => `${workspaceLinkOf(name)}/evaluation`;
