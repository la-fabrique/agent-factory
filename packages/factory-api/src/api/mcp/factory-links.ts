/** The page of the factory UI where Paul reads the agent's workspace. */
export function agentLinkOf(factoryUiUrl: string, agent: string): string {
    return new URL(`agents/${encodeURIComponent(agent)}`, factoryUiUrl.endsWith('/') ? factoryUiUrl : `${factoryUiUrl}/`).href;
}

/** The same page, opened on one file. */
export function fileLinkOf(factoryUiUrl: string, agent: string, path: string): string {
    const link = new URL(agentLinkOf(factoryUiUrl, agent));
    link.searchParams.set('file', path);
    return link.href;
}
