import { randomUUID } from 'node:crypto';
import type { Json } from '../../../shared/json.ts';
import { caseOf, type Evaluation, environmentOf, isDefinitionOf, maskedOf, resultsFor, type ToolAccess } from '../domain/evaluation.ts';
import { type EvaluationRequest, isRefusal, type Refusal, requestOf } from '../domain/evaluation-request.ts';
import type { AgentRunner, ToolAccessStore, Workspaces } from './ports.ts';

type Dependencies = {
    workspaces: Workspaces;
    access: ToolAccessStore;
    runner: AgentRunner;
    /** The variables the evaluation sets itself, which no tool may set. */
    reservedVariables: string[];
    /** What the agent holds besides its tools' access, and no reason may show. */
    secrets: string[];
};

/** unknown: the workspace does not hold the definition to evaluate. */
export type Start = { ok: true; evaluation: Evaluation } | { ok: false; kind: Refusal['kind'] | 'unknown'; reason: string };

// Kept in memory: the factory reads an evaluation as soon as it ends, and a restart only loses evaluations in progress,
// which the factory then reports as failed.
const KEPT_EVALUATIONS = 200;

export class EvaluateAgents {
    private readonly deps: Dependencies;
    private readonly evaluations = new Map<string, Evaluation>();

    constructor(deps: Dependencies) {
        this.deps = deps;
    }

    /** Answers at once; the evaluation then runs in the background. */
    async start(body: Json | undefined): Promise<Start> {
        const request = requestOf(body);
        if (isRefusal(request)) return { ok: false, ...request };
        const definition = await this.deps.workspaces.definitionOf(request.agent.package.reference);
        if (definition === undefined || !isDefinitionOf(definition, request.agent.package.digest)) {
            return { ok: false, kind: 'unknown', reason: `the workspace ${request.agent.package.reference} does not hold this definition` };
        }
        const evaluation: Evaluation = { id: randomUUID(), state: 'running' };
        this.keep(evaluation);
        void this.evaluate(evaluation.id, request);
        return { ok: true, evaluation };
    }

    find(id: string): Evaluation | undefined {
        return this.evaluations.get(id);
    }

    private async evaluate(id: string, { agent, examples }: EvaluationRequest): Promise<void> {
        try {
            const environment = environmentOf(await this.accessOf(agent.tools), this.deps.reservedVariables);
            if (typeof environment === 'string') return this.keep({ id, state: 'failed', reason: environment });
            const cases = new Map(examples.map(example => [example.id, caseOf(example)]));
            const outcome = await this.deps.runner.run({ reference: agent.package.reference, engineImage: agent.engineImage, cases, environment });
            const evaluation: Evaluation = outcome.ok
                ? { id, state: 'done', results: resultsFor(examples, outcome.results) }
                : { id, state: 'failed', reason: outcome.reason };
            this.keep(maskedOf(evaluation, [...Object.values(environment), ...this.deps.secrets]));
        } catch (error) {
            this.keep({ id, state: 'failed', reason: error instanceof Error ? error.message : String(error) });
        }
    }

    private async accessOf(tools: string[]): Promise<Map<string, ToolAccess>> {
        return new Map(await Promise.all(tools.map(async tool => [tool, await this.deps.access.accessOf(tool)] as const)));
    }

    private keep(evaluation: Evaluation): void {
        this.evaluations.delete(evaluation.id);
        this.evaluations.set(evaluation.id, evaluation);
        const oldest = this.evaluations.keys().next().value;
        if (this.evaluations.size > KEPT_EVALUATIONS && oldest !== undefined) this.evaluations.delete(oldest);
    }
}
