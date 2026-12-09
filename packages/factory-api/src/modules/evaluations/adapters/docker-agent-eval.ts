import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { definitionPath, examplesDir, workspaceDir } from '../../workspaces/index.ts';
import type { Evaluator, EvaluatorRun } from '../application/ports.ts';
import { resultsOf } from './eval-report.ts';

export type DockerAgentEvalOptions = {
    binary: string;
    definitionsDir: string;
    /** The image Docker Agent is copied from into each evaluated agent: the version the published agents run. */
    agentImage: string;
    baseImage: string;
    /** provider/model, as Docker Agent names it. */
    judgeModel: string;
    containerRuntime: string;
    llmBaseUrl: string;
    /** One key for every evaluation, the judge's included: the factory gives no agent its own key before publication. */
    llmKey: string;
    timeoutMs: number;
    /** Where the docker CLI reaches the engine, and the settings of the container runtime. */
    env: NodeJS.ProcessEnv;
};

export class DockerAgentEval implements Evaluator {
    private readonly options: DockerAgentEvalOptions;

    constructor(options: DockerAgentEvalOptions) {
        this.options = options;
    }

    async run(name: string): Promise<EvaluatorRun> {
        const output = await mkdtemp(join(tmpdir(), 'evaluation-'));
        try {
            const failure = await this.evaluate(name, output);
            const report = await reportIn(output);
            const results = report === undefined ? undefined : resultsOf(report);
            if (report === undefined || results === undefined) return { ok: false, reason: failure ?? "Docker Agent n'a rendu aucun rapport d'évaluation" };
            return { ok: true, results, report };
        } finally {
            await rm(output, { recursive: true, force: true });
        }
    }

    // The exit code says little: eval exits 0 when examples fail, and the report is what counts.
    private evaluate(name: string, output: string): Promise<string | undefined> {
        const { binary, definitionsDir, agentImage, baseImage, judgeModel, containerRuntime, llmBaseUrl, llmKey, timeoutMs } = this.options;
        const args = [
            'eval',
            join(definitionsDir, workspaceDir(name), definitionPath(name)),
            join(definitionsDir, examplesDir(name)),
            ...['--output', output, '--agent-image', agentImage, '--base-image', baseImage, '--judge-model', judgeModel],
            ...['--container-runtime', containerRuntime],
            // Without a value, the key is read from the environment and never shows on a command line.
            ...['-e', 'ANTHROPIC_API_KEY', '-e', 'ANTHROPIC_BASE_URL']
        ];
        const env = {
            ...this.options.env,
            ANTHROPIC_API_KEY: llmKey,
            ANTHROPIC_BASE_URL: llmBaseUrl,
            TELEMETRY_ENABLED: 'false',
            NO_COLOR: '1',
            // BuildKit needs a session the factory's Docker proxy does not let through; the classic builder does not.
            DOCKER_BUILDKIT: '0'
        };
        return new Promise(resolve => {
            execFile(binary, args, { env, timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 }, (error, _stdout, stderr) => {
                resolve(error ? lastLines(stderr) || error.message : undefined);
            });
        });
    }
}

async function reportIn(output: string): Promise<string | undefined> {
    const report = (await readdir(output)).find(file => file.endsWith('.json'));
    return report === undefined ? undefined : readFile(join(output, report), 'utf8');
}

const lastLines = (text: string): string =>
    text
        .split('\n')
        .map(line => line.trimEnd())
        .filter(line => line !== '')
        .slice(-8)
        .join('\n');
