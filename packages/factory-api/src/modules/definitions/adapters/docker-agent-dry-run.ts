import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DefinitionLoader, Outcome } from '../application/ports.ts';

export type DryRunOptions = {
    // Pinned in the factory-api image to the version agents run with, so the check matches what will run.
    binary: string;
    timeoutMs: number;
    env: NodeJS.ProcessEnv;
};

const ANSI_ESCAPE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');

// `docker agent run --dry-run` requires the LLM provider key in its environment, even though it does not use it.
export class DockerAgentDryRun implements DefinitionLoader {
    private readonly options: DryRunOptions;

    constructor(options: DryRunOptions) {
        this.options = options;
    }

    async load(yaml: string): Promise<Outcome> {
        const dir = await mkdtemp(join(tmpdir(), 'definition-'));
        try {
            const file = join(dir, 'agent.yaml');
            await writeFile(file, yaml, 'utf8');
            return await this.dryRun(file);
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    }

    private dryRun(file: string): Promise<Outcome> {
        // Docker Agent refuses to load a model whose key variable is unset, even though a dry run never calls the LLM.
        const env = { ...this.options.env, TELEMETRY_ENABLED: 'false', NO_COLOR: '1', ANTHROPIC_API_KEY: 'dry-run-only' };
        return new Promise(resolve => {
            execFile(this.options.binary, ['run', '--dry-run', file], { env, timeout: this.options.timeoutMs }, (error, stdout, stderr) => {
                if (!error) return resolve({ ok: true, value: undefined });
                resolve({ ok: false, reason: failureReason(`${stderr}\n${stdout}`, error.message) });
            });
        });
    }
}

// Falls back to the process error when Docker Agent prints nothing.
function failureReason(output: string, fallback: string): string {
    const lines = output
        .replace(ANSI_ESCAPE, '')
        .split('\n')
        .map(line => line.trimEnd())
        .filter(line => line.trim() !== '');
    const start = lines.findIndex(line => line.startsWith('Error:'));
    const relevant = start >= 0 ? lines.slice(start) : lines;
    return relevant.slice(0, 8).join('\n') || fallback;
}
