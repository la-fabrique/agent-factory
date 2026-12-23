import { type AgentRegistry, hostOf } from './agent-registry.ts';
import { DEFAULT_SCENARIO, SCENARIOS } from './scenarios.ts';

/** The part of the contract's AgentDeployment this mock reads. */
export type Deployment = { revision: string; groups?: string[] };

// Where the produced-agent image serves AG-UI: the deployer knows it, whatever the request says.
const ENTRY = { protocol: 'ag-ui', port: 8084, path: '/ag-ui' };

export type Status = {
    name: string;
    state: 'starting' | 'ready' | 'failed';
    reason?: string;
    servedRevision?: string;
    endpoint?: { protocol: string; url: string };
};

// The agents this mock says it runs. It starts nothing: an agent is "ready" once the registry offers it.
export class Agents {
    private readonly registry: AgentRegistry;
    private readonly statuses = new Map<string, Status>();
    private readonly work = new Map<string, Promise<void>>();
    private received: { name: string; deployment: Deployment }[] = [];
    // A single scenario is active at a time: test scenarios must run one after another.
    private scenario = DEFAULT_SCENARIO;

    constructor(registry: AgentRegistry) {
        this.registry = registry;
    }

    /** Also forgets the requests received, so that a test never sees another test's. */
    selectScenario(name: string): void {
        this.scenario = name;
        this.received = [];
    }

    requests(): { name: string; deployment: Deployment }[] {
        return this.received;
    }

    statusOf(name: string): Status | undefined {
        return this.statuses.get(name);
    }

    deploy(name: string, deployment: Deployment): Status {
        this.received.push({ name, deployment });
        const served = this.statuses.get(name);
        const starting: Status = { ...served, name, state: 'starting', reason: undefined };
        this.statuses.set(name, starting);
        void this.inTurn(name, () => this.start(name, deployment));
        return starting;
    }

    async remove(name: string): Promise<void> {
        await this.inTurn(name, async () => {
            if (!(await this.registry.isTakenByAnother(name))) await this.registry.withdraw(name);
            this.statuses.delete(name);
        });
    }

    // The previous version, if any, stays the one served when the new one fails.
    private async start(name: string, { revision, groups = [] }: Deployment): Promise<void> {
        const previous = this.statuses.get(name);
        const failed = (reason: string) => this.statuses.set(name, { ...previous, name, state: 'failed', reason });
        const failure = SCENARIOS[this.scenario]?.startFailure;
        if (failure !== undefined && previous?.servedRevision !== revision) {
            failed(failure);
            return;
        }
        try {
            await this.registry.declare({ name, port: ENTRY.port, path: ENTRY.path, groups });
            const endpoint = { protocol: ENTRY.protocol, url: `http://${hostOf(name)}:${ENTRY.port}${ENTRY.path}` };
            this.statuses.set(name, { name, state: 'ready', servedRevision: revision, endpoint });
        } catch (error) {
            failed(error instanceof Error ? error.message : String(error));
        }
    }

    // What is asked of one agent is done in the order it was asked.
    private inTurn(name: string, task: () => Promise<void>): Promise<void> {
        const previous = this.work.get(name) ?? Promise.resolve();
        const next = previous.catch(() => undefined).then(task);
        this.work.set(name, next);
        return next;
    }
}
