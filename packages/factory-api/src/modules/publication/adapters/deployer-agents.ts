import { createHash } from 'node:crypto';
import type { AgentDeployer, AgentDeployment } from '../application/ports.ts';

/** How the factory reaches the agent deployer: its address, and a token it accepts, fresh on every call. */
export type AgentDeployerAccess = { url: URL; token: () => Promise<string> };

export type DeployerAgentsConfig = {
    deployer: AgentDeployerAccess;
    readyTimeoutMs: number;
};

const POLL_MS = 1000;

// The factory does not know which programs the scripts and skills of an agent call. It names the set every agent may
// count on: a deployer that lacks one refuses the agent when it is published, before it fails in front of a person.
const PROGRAMS = ['bash', 'curl', 'gh', 'git', 'jq', 'node', 'npm', 'python3'];
const UNREACHABLE = "deployer d'agents injoignable";

type AgentStatus = { state?: string; reason?: string; servedRevision?: string };

// The deployer contract: the factory says which agent to run, by names and references; the deployer draws its secrets,
// runs it on the company's runtime and declares it in the agent registry.
export class DeployerAgents implements AgentDeployer {
    private readonly config: DeployerAgentsConfig;

    constructor(config: DeployerAgentsConfig) {
        this.config = config;
    }

    // The same request gives the same revision: the deployer then keeps the running agent as it is.
    async deploy(deployment: AgentDeployment): Promise<void> {
        const request = this.requestOf(deployment);
        await this.call('PUT', deployment.name, request, [202]);
        await this.waitReady(deployment.name, request.revision);
    }

    /** Stops the agent and removes it from the chat; nothing to do when it is not there. */
    async withdraw(name: string): Promise<void> {
        await this.call('DELETE', name, undefined, [204]);
    }

    // The workspace travels by reference: the agent's name and the digest of the files of its published version.
    private requestOf({ name, version, llm, tools, groups }: AgentDeployment) {
        const run = { package: { reference: name, digest: `sha256:${version}` }, llm, tools };
        // Outside the revision: naming the programs must not replace the agents that already run.
        return { revision: revisionOf(run), ...run, auth: { mode: 'static' }, groups, needs: { programs: PROGRAMS } };
    }

    private async waitReady(name: string, revision: string): Promise<void> {
        const deadline = Date.now() + this.config.readyTimeoutMs;
        while (Date.now() < deadline) {
            const status = (await this.call('GET', name, undefined, [200, 404])) as AgentStatus | undefined;
            // The deployer answered the request: an agent it no longer knows has stopped.
            if (status === undefined) throw new Error("l'agent s'est arrêté au démarrage");
            if (status.state === 'failed') throw new Error(status.reason ?? "l'agent ne démarre pas");
            if (status.state === 'ready' && status.servedRevision === revision) return;
            await new Promise(resolve => setTimeout(resolve, POLL_MS));
        }
        // The deployer stops the start in progress: without it, the agent could still come up after this refusal.
        const late = `l'agent ne répond pas après ${this.config.readyTimeoutMs / 1000} s`;
        const withdrawal = await this.withdraw(name).then(
            () => undefined,
            (error: unknown) => (error instanceof Error ? error.message : String(error))
        );
        throw new Error(withdrawal === undefined ? late : `${late}, et il n'a pas pu être retiré (${withdrawal})`);
    }

    // undefined for an answer without a body.
    private async call(method: string, name: string, body: unknown, expected: number[]): Promise<unknown> {
        const response = await fetch(new URL(`/agents/${encodeURIComponent(name)}`, this.config.deployer.url), {
            method,
            headers: {
                authorization: `Bearer ${await this.config.deployer.token()}`,
                ...(body === undefined ? {} : { 'content-type': 'application/json' })
            },
            body: body === undefined ? undefined : JSON.stringify(body)
        }).catch(() => undefined);
        if (response === undefined) throw new Error(UNREACHABLE);
        const text = await response.text();
        if (!expected.includes(response.status)) {
            const problem = text === '' ? undefined : (JSON.parse(text) as { title?: string; detail?: string });
            throw new Error(`deployer d'agents : ${problem?.title ?? `réponse ${response.status} à ${method}`}`);
        }
        return text === '' || response.status === 404 ? undefined : (JSON.parse(text) as unknown);
    }
}

const revisionOf = (run: unknown): string => createHash('sha256').update(JSON.stringify(run)).digest('hex').slice(0, 16);
