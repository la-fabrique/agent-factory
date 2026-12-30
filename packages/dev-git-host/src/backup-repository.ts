import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { git } from './git.ts';

export type TreeEntry = { path: string; mode: string; sha?: string | null; content?: string };
export type Pull = { number: number; state: 'open' | 'closed'; merged_at: string | null; head: string; base: string; title: string; body: string };

const ROOT = '/tmp/backup-repositories';
const NO_OBJECT = '0'.repeat(40);
const ACCOUNT = {
    GIT_AUTHOR_NAME: 'factory',
    GIT_AUTHOR_EMAIL: 'factory@example.com',
    GIT_COMMITTER_NAME: 'factory',
    GIT_COMMITTER_EMAIL: 'factory@example.com'
};
export const DEFAULT_BRANCH = 'main';

/** A bare repository, changed as GitHub's API changes one: object by object. */
export class BackupRepository {
    readonly pulls: Pull[] = [];
    readonly name: string;
    token: string;
    isSilent = false;
    private readonly directory: string;

    private constructor(name: string, token: string) {
        this.name = name;
        this.token = token;
        this.directory = `${ROOT}/${name}.git`;
    }

    static async create(name: string, token: string): Promise<BackupRepository> {
        const repository = new BackupRepository(name, token);
        await rm(repository.directory, { recursive: true, force: true });
        await git(['init', '--quiet', '--bare', `--initial-branch=${DEFAULT_BRANCH}`, repository.directory]);
        await repository.addFiles({ 'README.md': Buffer.from(`# ${name}\n`).toString('base64') });
        return repository;
    }

    static removeAll = (): Promise<void> => rm(ROOT, { recursive: true, force: true });

    /** Undefined for a branch that does not exist. */
    async headOf(branch: string): Promise<string | undefined> {
        return (await this.text(['for-each-ref', '--format=%(objectname)', `refs/heads/${branch}`])) || undefined;
    }

    async branches(): Promise<string[]> {
        return (await this.text(['for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads'])).split('\n').filter(name => name !== '');
    }

    async commit(sha: string): Promise<{ sha: string; tree: { sha: string }; parents: { sha: string }[]; message: string }> {
        const [tree = '', parents = '', ...message] = (await this.text(['show', '--no-patch', '--format=%T%n%P%n%B', sha])).split('\n');
        return {
            sha,
            tree: { sha: tree },
            parents: parents
                .split(' ')
                .filter(parent => parent !== '')
                .map(parent => ({ sha: parent })),
            message: message.join('\n')
        };
    }

    /** size: the bytes of a file, as GitHub gives them; absent for a folder or another repository. */
    async tree(sha: string): Promise<{ path: string; mode: string; type: string; sha: string; size?: number }[]> {
        const lines = (await this.run(['ls-tree', '-r', '-t', '-l', '-z', sha])).toString('utf8').split('\0');
        return lines.filter(Boolean).map(line => {
            const [mode = '', type = '', id = '', bytes = ''] = line.slice(0, line.indexOf('\t')).split(/ +/);
            const size = type === 'blob' ? { size: Number(bytes) } : {};
            return { path: line.slice(line.indexOf('\t') + 1), mode, type, sha: id, ...size };
        });
    }

    /** A file in base64, by the id git gives it. */
    async blob(sha: string): Promise<string> {
        return (await this.run(['cat-file', 'blob', sha])).toString('base64');
    }

    /** The files of a branch in base64, by path. */
    async files(branch: string): Promise<Record<string, string>> {
        const blobs = (await this.tree(branch)).filter(({ type }) => type === 'blob');
        return Object.fromEntries(await Promise.all(blobs.map(async ({ path, sha }) => [path, await this.blob(sha)] as const)));
    }

    /** Undefined when an entry removes a file the base does not hold, which GitHub refuses. */
    async createTree(base: string | undefined, entries: TreeEntry[]): Promise<string | undefined> {
        const held = new Set(base === undefined ? [] : (await this.tree(base)).map(({ path }) => path));
        if (entries.some(({ path, sha }) => sha === null && !held.has(path))) return undefined;
        const index = { GIT_INDEX_FILE: `/tmp/index-${randomUUID()}` };
        await this.run(base === undefined ? ['read-tree', '--empty'] : ['read-tree', base], undefined, index);
        const lines: string[] = [];
        for (const { path, mode, sha, content } of entries) {
            const id = sha === null ? NO_OBJECT : (sha ?? (await this.text(['hash-object', '-w', '--stdin'], Buffer.from(content ?? ''))));
            lines.push(`${sha === null ? '0' : mode} ${id}\t${path}\0`);
        }
        await this.run(['update-index', '-z', '--index-info'], Buffer.from(lines.join('')), index);
        const tree = await this.text(['write-tree'], undefined, index);
        await rm(index.GIT_INDEX_FILE, { force: true });
        return tree;
    }

    createCommit(message: string, tree: string, parents: string[]): Promise<string> {
        return this.text(['commit-tree', tree, ...parents.flatMap(parent => ['-p', parent])], Buffer.from(message), ACCOUNT);
    }

    async isAncestor(ancestor: string, commit: string): Promise<boolean> {
        return (await this.text(['merge-base', ancestor, commit])) === ancestor;
    }

    async setHead(branch: string, commit: string): Promise<void> {
        await this.run(['update-ref', `refs/heads/${branch}`, commit]);
    }

    /** Adds files in base64 to a branch, as a person of the company would; a new branch starts from the default one. */
    async addFiles(files: Record<string, string>, branch = DEFAULT_BRANCH): Promise<void> {
        const head = (await this.headOf(branch)) ?? (await this.headOf(DEFAULT_BRANCH));
        const entries: TreeEntry[] = [];
        for (const [path, content] of Object.entries(files)) {
            entries.push({ path, mode: '100644', sha: await this.text(['hash-object', '-w', '--stdin'], Buffer.from(content, 'base64')) });
        }
        const tree = await this.createTree(head, entries);
        if (tree === undefined) throw new Error('no tree');
        await this.setHead(branch, await this.createCommit('Add files', tree, head === undefined ? [] : [head]));
    }

    /** Merges as GitHub's button does; rejects on a conflict. deletesBranch: as a repository set to delete the merged
     * branches does. */
    async merge(pull: Pull, deletesBranch: boolean): Promise<void> {
        const [base, head] = [await this.headOf(pull.base), await this.headOf(pull.head)];
        if (base === undefined || head === undefined) throw new Error('branch missing');
        const tree = await this.text(['merge-tree', '--write-tree', base, head]);
        await this.setHead(pull.base, await this.createCommit(`Merge ${pull.title}`, tree, [base, head]));
        pull.state = 'closed';
        pull.merged_at = new Date().toISOString();
        if (deletesBranch) await this.run(['update-ref', '-d', `refs/heads/${pull.head}`]);
    }

    private run(args: string[], input?: Buffer, env?: Record<string, string>): Promise<Buffer> {
        return git(['-C', this.directory, ...args], input, env);
    }

    private async text(args: string[], input?: Buffer, env?: Record<string, string>): Promise<string> {
        return (await this.run(args, input, env)).toString('utf8').trimEnd();
    }
}
