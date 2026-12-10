/** How the factory reaches the agent registry: its address, and a token the registry accepts, fresh on every call. */
export type AgentRegistryAccess = { url: URL; token: () => Promise<string> };

/** undefined when the registry cannot be reached; a token that cannot be obtained throws. */
export async function callAgentRegistry(access: AgentRegistryAccess, path: string, init: RequestInit = {}): Promise<Response | undefined> {
    const authorization = `Bearer ${await access.token()}`;
    const headers = { ...(init.headers as Record<string, string> | undefined), authorization };
    return fetch(new URL(path, access.url), { ...init, headers }).catch(() => undefined);
}
