import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentRun, AgentRunner, RunOutcome } from '../application/ports.ts';
import { resultsOf } from './eval-report.ts';

export type DockerAgentEvalOptions = {
    binary: string;
    /** Where the definition of a workspace lies, as the evaluator sees the definitions volume. */
    definitionPathOf: (reference: string) => string;
    baseImage: string;
    /** provider/model, as Docker Agent names it. */
    judgeModel: string;
    containerRuntime: string;
    llmBaseUrl: string;
    /** One key for every evaluation, the judge's included: no agent has its own key before publication. */
    llmKey: string;
    timeoutMs: number;
    /** Where the docker CLI reaches the engine, and the settings of the container runtime. */
    env: NodeJS.ProcessEnv;
};

// What the evaluation sets itself, then what the docker CLI reads even when the evaluator does not set it.
const EVALUATION_VARIABLES = [
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_BASE_URL',
    'TELEMETRY_ENABLED',
    'NO_COLOR',
    'DOCKER_BUILDKIT',
    'DOCKER_HOST',
    'PATH',
    'HOME',
    'DOCKER_CONFIG',
    'DOCKER_CONTEXT',
    'DOCKER_API_VERSION',
    'DOCKER_CERT_PATH',
    'DOCKER_TLS_VERIFY',
    'LD_PRELOAD',
    'LD_LIBRARY_PATH',
    ...['HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'ALL_PROXY'].flatMap(proxy => [proxy, proxy.toLowerCase()])
];

/**
 * The variables no tool access may set. The values of the tools travel in the environment of Docker Agent, where the
 * docker CLI and the container runtime read their own settings: a tool naming one of them would move the evaluation to
 * another engine, network or volume.
 */
export const reservedVariablesOf = (env: NodeJS.ProcessEnv): string[] => [...new Set([...EVALUATION_VARIABLES, ...Object.keys(env)])];

export class DockerAgentEval implements AgentRunner {
    private readonly options: DockerAgentEvalOptions;

    constructor(options: DockerAgentEvalOptions) {
        this.options = options;
    }

    async run(run: AgentRun): Promise<RunOutcome> {
        const work = await mkdtemp(join(tmpdir(), 'evaluation-'));
        try {
            const cases = join(work, 'cases');
            const output = join(work, 'output');
            await writeCases(cases, run);
            await mkdir(output);
            const failure = await this.evaluate(run, cases, output);
            const report = await reportIn(output);
            const results = report === undefined ? undefined : resultsOf(report);
            if (results === undefined) return { ok: false, reason: failure ?? 'Docker Agent gave no evaluation report' };
            return { ok: true, results };
        } finally {
            await rm(work, { recursive: true, force: true });
        }
    }

    // The exit code says little: eval exits 0 when examples fail, and the report is what counts.
    private evaluate(run: AgentRun, cases: string, output: string): Promise<string | undefined> {
        const { binary, definitionPathOf, baseImage, judgeModel, containerRuntime, llmBaseUrl, llmKey, timeoutMs } = this.options;
        const args = [
            'eval',
            definitionPathOf(run.reference),
            cases,
            ...['--output', output, '--agent-image', run.engineImage, '--base-image', baseImage, '--judge-model', judgeModel],
            ...['--container-runtime', containerRuntime],
            // Without a value, a variable is read from the environment: no key nor tool access shows on a command line.
            ...['ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL', ...Object.keys(run.environment)].flatMap(variable => ['-e', variable])
        ];
        const env = {
            ...this.options.env,
            ...run.environment,
            ANTHROPIC_API_KEY: llmKey,
            ANTHROPIC_BASE_URL: llmBaseUrl,
            TELEMETRY_ENABLED: 'false',
            NO_COLOR: '1',
            // BuildKit needs a session the evaluator's Docker proxy does not let through; the classic builder does not.
            DOCKER_BUILDKIT: '0'
        };
        return new Promise(resolve => {
            execFile(binary, args, { env, timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 }, (error, _stdout, stderr) => {
                resolve(error ? lastLines(stderr) || error.message : undefined);
            });
        });
    }
}

// Named by position: an example id is the factory's, and need not make a valid file name.
async function writeCases(dir: string, run: AgentRun): Promise<void> {
    await mkdir(dir);
    let position = 0;
    for (const evalCase of run.cases.values()) {
        position += 1;
        await writeFile(join(dir, `${position}.json`), JSON.stringify(evalCase, null, 2));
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
