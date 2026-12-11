// What the agent deployer runs, read and withdrawn as a company pipeline would: with the publisher's token.
import { deployerPublisherToken } from './oidc.ts';

const deployerUrl = process.env.AGENT_DEPLOYER_URL ?? 'http://localhost:12123';

export type DeployedAgent = { name: string; state: string; reason?: string; servedRevision?: string };

async function deployer(method: string, path: string): Promise<Response> {
    const response = await fetch(new URL(path, deployerUrl), { method, headers: { authorization: `Bearer ${await deployerPublisherToken('publisher')}` } });
    if (!response.ok && response.status !== 404) throw new Error(`agent deployer: HTTP ${response.status} at ${method} ${path}: ${await response.text()}`);
    return response;
}

/** undefined when the deployer neither runs nor starts the agent. */
export async function deployedAgent(name: string): Promise<DeployedAgent | undefined> {
    const response = await deployer('GET', `/agents/${encodeURIComponent(name)}`);
    return response.status === 404 ? undefined : ((await response.json()) as DeployedAgent);
}

export async function listDeployedAgents(): Promise<DeployedAgent[]> {
    return ((await (await deployer('GET', '/agents')).json()) as { agents: DeployedAgent[] }).agents;
}

/** Stops the agent, withdraws it from the chat and erases its secrets. */
export async function removeDeployedAgent(name: string): Promise<void> {
    await deployer('DELETE', `/agents/${encodeURIComponent(name)}`);
}
