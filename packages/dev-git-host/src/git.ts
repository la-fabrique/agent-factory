import { spawn } from 'node:child_process';

/** Runs git and gives what it writes; rejects when it fails. */
export function git(args: string[], input?: Buffer, env: Record<string, string> = {}): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        const child = spawn('git', args, { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, ...env } });
        const output: Buffer[] = [];
        child.stdout.on('data', (chunk: Buffer) => output.push(chunk));
        child.on('error', reject);
        child.on('close', code => (code === 0 ? resolve(Buffer.concat(output)) : reject(new Error(`git ${args.join(' ')}: exit ${code}`))));
        child.stdin.end(input);
    });
}
