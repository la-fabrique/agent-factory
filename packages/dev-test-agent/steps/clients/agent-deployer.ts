// What the factory asked the agent deployer for, and what the deployer answers it, read and withdrawn as a company
// pipeline would: with the publisher's token. The deployer of the scenarios is a mock, which runs no agent.
import { deployerPublisherToken } from './oidc.ts';

const deployerUrl = process.env.AGENT_DEPLOYER_URL ?? 'http://localhost:12123';

export type DeployedAgent = { name: string; state: string; reason?: string; servedRevision?: string };

/** What the factory asks for: names and references only. */
export type RequestedDeployment = { revision: string; package: { reference: string; digest: string }; tools?: string[] };

async function deployer(method: string, path: string, body?: unknown): Promise<Response> {
    const response = await fetch(new URL(path, deployerUrl), {
        method,
        headers: { authorization: `Bearer ${await deployerPublisherToken('publisher')}`, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    if (!response.ok && response.status !== 404) throw new Error(`agent deployer: HTTP ${response.status} at ${method} ${path}: ${await response.text()}`);
    return response;
}

/** undefined when the deployer neither runs nor starts the agent. */
export async function deployedAgent(name: string): Promise<DeployedAgent | undefined> {
    const response = await deployer('GET', `/agents/${encodeURIComponent(name)}`);
    return response.status === 404 ? undefined : ((await response.json()) as DeployedAgent);
}

/** Every deployment of the agent the factory asked for since the scenario started, oldest first. */
export async function requestedDeployments(name: string): Promise<RequestedDeployment[]> {
    const { requests } = (await (await deployer('GET', '/requests')).json()) as { requests: { name: string; deployment: RequestedDeployment }[] };
    return requests.filter(request => request.name === name).map(request => request.deployment);
}

/** The deployment the deployer runs now, as the factory asked for it. */
export async function servedDeployment(name: string): Promise<RequestedDeployment> {
    const status = await deployedAgent(name);
    const served = (await requestedDeployments(name)).findLast(deployment => deployment.revision === status?.servedRevision);
    if (served === undefined) throw new Error(`the deployer does not run ${name}: ${JSON.stringify(status)}`);
    return served;
}

/** Withdraws the agent from the chat. */
export async function removeDeployedAgent(name: string): Promise<void> {
    await deployer('DELETE', `/agents/${encodeURIComponent(name)}`);
}

/** Also forgets the deployments asked for so far. */
export async function selectDeployerScenario(name: 'dev' | 'agents-do-not-start'): Promise<void> {
    await deployer('PUT', '/scenario', { name });
}
