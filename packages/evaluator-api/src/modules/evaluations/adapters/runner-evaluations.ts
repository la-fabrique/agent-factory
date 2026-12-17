import type { EvaluationRequest, Runner, RunnerRun } from '../application/ports.ts';
import type { ExampleResult } from '../domain/evaluation.ts';

/** How the evaluator API reaches the runner: its address, and a token it accepts, fresh on every call. */
export type RunnerAccess = { url: URL; token: () => Promise<string> };

export type RunnerEvaluationsConfig = {
    runner: RunnerAccess;
    /** The produced-agent image, Docker Agent at a pinned commit: the agent is evaluated on the engine it is published on. */
    image: string;
    timeoutMs: number;
    pollMs?: number;
};

type Evaluation = { id?: string; state?: string; reason?: string; results?: ExampleResult[] };

const UNREACHABLE = "exécuteur d'évaluations injoignable";

// The runner contract: the evaluator API says which agent to evaluate on which examples, by names and references; the
// runner gives the agent the access of its company tools, runs it and has its answers judged.
export class RunnerEvaluations implements Runner {
    private readonly config: RunnerEvaluationsConfig;

    constructor(config: RunnerEvaluationsConfig) {
        this.config = config;
    }

    async run({ name, digest, llm, tools, examples }: EvaluationRequest): Promise<RunnerRun> {
        // The workspace travels by reference: the agent's own folder, with the digest of the definition to evaluate.
        const agent = { name, engine: { image: this.config.image }, package: { reference: name, digest }, llm, tools };
        try {
            const started = await this.call('POST', '/evaluations', { agent, examples });
            return await this.outcomeOf(started);
        } catch (error) {
            return { ok: false, reason: error instanceof Error ? error.message : String(error) };
        }
    }

    private async outcomeOf(started: Evaluation): Promise<RunnerRun> {
        const deadline = Date.now() + this.config.timeoutMs;
        let evaluation = started;
        while (evaluation.state === 'running' && Date.now() < deadline) {
            await new Promise(resolve => setTimeout(resolve, this.config.pollMs ?? 1000));
            evaluation = await this.call('GET', `/evaluations/${encodeURIComponent(started.id ?? '')}`);
        }
        if (evaluation.state === 'done') return { ok: true, results: evaluation.results ?? [], report: JSON.stringify(evaluation) };
        if (evaluation.state === 'failed') return { ok: false, reason: `évaluation impossible : ${evaluation.reason ?? 'sans motif'}` };
        return { ok: false, reason: `l'évaluation n'est pas finie après ${this.config.timeoutMs / 1000} s` };
    }

    private async call(method: string, path: string, body?: unknown): Promise<Evaluation> {
        const response = await fetch(new URL(path, this.config.runner.url), {
            method,
            headers: {
                authorization: `Bearer ${await this.config.runner.token()}`,
                ...(body === undefined ? {} : { 'content-type': 'application/json' })
            },
            body: body === undefined ? undefined : JSON.stringify(body)
        }).catch(() => undefined);
        if (response === undefined) throw new Error(UNREACHABLE);
        const text = await response.text();
        const parsed = (text === '' ? {} : JSON.parse(text)) as Evaluation & { title?: string };
        if (!response.ok) throw new Error(`exécuteur d'évaluations : ${parsed.title ?? `réponse ${response.status} à ${method}`}`);
        return parsed;
    }
}
