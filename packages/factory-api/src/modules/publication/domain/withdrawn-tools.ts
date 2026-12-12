/** A company tool as the factory gave it to a published agent: its title still names it once the IT withdrew it. */
export type PublishedTool = { name: string; title: string };

/** The company tools of a published agent that the IT no longer prepares. */
export const withdrawnToolsOf = (tools: PublishedTool[], prepared: Set<string>): PublishedTool[] => tools.filter(tool => !prepared.has(tool.name));

export const deactivationReason = (withdrawn: PublishedTool[]): string =>
    `the IT withdrew ${withdrawn.length === 1 ? 'the tool' : 'the tools'} ${withdrawn.map(tool => `« ${tool.title} »`).join(', ')}: build the agent again without ${withdrawn.length === 1 ? 'it' : 'them'}`;
