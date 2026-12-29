import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';

/** The files of each branch, by path, in base64. */
export type RepositoryContent = { defaultBranch: string; branches: Record<string, Record<string, string>> };

export const PROJECT_ROOT = '/tmp/repositories';
export const REPOSITORY_PATH = '/paul/agents.git';
const DIRECTORY = `${PROJECT_ROOT}${REPOSITORY_PATH}`;

export const removeRepository = (): Promise<void> => rm(DIRECTORY, { recursive: true, force: true });

export async function writeRepository({ defaultBranch, branches }: RepositoryContent): Promise<void> {
    await removeRepository();
    await git(['init', '--quiet', '--bare', `--initial-branch=${defaultBranch}`, DIRECTORY]);
    await git(['-C', DIRECTORY, 'fast-import', '--quiet'], Buffer.concat(Object.entries(branches).flatMap(([branch, files]) => commitOf(branch, files))));
}

// The format git fast-import reads: a commit without a parent, then each of its files.
function commitOf(branch: string, files: Record<string, string>): Buffer[] {
    return [
        Buffer.from(`commit refs/heads/${branch}\ncommitter Paul <paul@example.com> 0 +0000\ndata 0\n`),
        ...Object.entries(files).flatMap(([path, base64]) => {
            const content = Buffer.from(base64, 'base64');
            return [Buffer.from(`M 100644 inline ${path}\ndata ${content.length}\n`), content, Buffer.from('\n')];
        })
    ];
}

function git(args: string[], input?: Buffer): Promise<void> {
    return new Promise((resolve, reject) => {
        const child = spawn('git', args, { stdio: ['pipe', 'inherit', 'inherit'] });
        child.on('error', reject);
        child.on('close', code => (code === 0 ? resolve() : reject(new Error(`git ${args.join(' ')}: exit ${code}`))));
        child.stdin.end(input);
    });
}
