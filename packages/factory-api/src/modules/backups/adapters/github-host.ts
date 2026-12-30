import { isUtf8 } from 'node:buffer';
import { isExecutableFile } from '../../workspaces/index.ts';
import type { FolderContent, FolderToRead, GitHost, OpenedRepository } from '../application/ports.ts';
import type { BackupCommit, Branch, PullRequest, RepositoryState } from '../domain/backup-plan.ts';
import { RepositoryFailure } from '../domain/repository-failure.ts';
import { GitHubApi } from './github-api.ts';

type Reference = { object: { sha: string } };
type Commit = { message: string; tree: { sha: string } };
/** size: the bytes of a file, absent for a folder or another repository. */
type TreeEntry = { path: string; mode: string; type: string; sha: string; size?: number };
type Tree = { sha: string; truncated: boolean; tree: TreeEntry[] };
type ListedBranch = { commit: string; tree: string; message: string; entries: TreeEntry[] };
type Pull = { html_url: string; state: 'open' | 'closed'; merged_at: string | null; body: string | null };
type Blob = { content: string; encoding: string };

const FILE = { mode: '100644', type: 'blob' };
const EXECUTABLE_FILE = { ...FILE, mode: '100755' };
// GitHub limits how many calls it takes at once.
const FILES_READ_AT_ONCE = 8;
// Far more than an agent has: beyond, the folder was chosen by mistake, and reading it would use up the calls the git
// host grants.
const MAX_FILES_READ = 500;

/** GitHub and GitHub Enterprise Server, over their REST API (https://docs.github.com/en/rest/git). */
export class GitHubHost implements GitHost {
    private readonly timeoutMs: number;

    constructor(timeoutMs: number) {
        this.timeoutMs = timeoutMs;
    }

    async read(repository: OpenedRepository, branch: string): Promise<RepositoryState> {
        const api = this.apiOf(repository);
        const { default_branch: name } = await api.get<{ default_branch: string }>('');
        // The latest one, whatever its state: merged, it still tells where the agent went once its branch is deleted.
        const latest = new URLSearchParams({ state: 'all', head: `${api.owner}:${branch}`, base: name, sort: 'created', direction: 'desc', per_page: '1' });
        const [defaultBranch, backupBranch, pulls] = await Promise.all([branchOf(api, name), branchOf(api, branch), api.get<Pull[]>(`/pulls?${latest}`)]);
        if (defaultBranch === undefined) throw new RepositoryFailure("le dépôt n'a pas de branche par défaut : il faut y créer un premier fichier");
        const { message: _, ...files } = defaultBranch;
        return { defaultBranch: { name, ...files }, backupBranch, pullRequest: pulls[0] === undefined ? undefined : pullRequestOf(pulls[0]) };
    }

    async readFolder(repository: OpenedRepository, { folder, branch: asked, maxBytes }: FolderToRead): Promise<FolderContent> {
        const api = this.apiOf(repository);
        const branch = asked ?? (await api.get<{ default_branch: string }>('')).default_branch;
        const listed = await listedBranchOf(api, branch);
        if (listed === undefined) return { status: 'no-branch', branch };
        const inFolder = listed.entries.filter(({ path }) => path.startsWith(`${folder}/`));
        if (inFolder.length === 0) return { status: 'no-folder', branch };
        // A link has no content of its own to read. A file beyond the limit alone is not downloaded to learn what it is:
        // nearly always an image or an archive, that would be left out once read.
        const toRead = inFolder.filter(entry => !isLink(entry) && (entry.size ?? 0) <= maxBytes);
        if (toRead.length > MAX_FILES_READ) return { status: 'too-large' };
        const nameOf = ({ path }: TreeEntry): string => path.slice(folder.length + 1);
        const leftOut = inFolder.filter(entry => !toRead.includes(entry)).map(nameOf);
        const files = new Map<string, string>();
        let bytes = 0;
        for (let start = 0; start < toRead.length; start += FILES_READ_AT_ONCE) {
            const batch = toRead.slice(start, start + FILES_READ_AT_ONCE);
            const texts = await Promise.all(batch.map(({ sha }) => this.textOf(repository, sha)));
            for (const [index, entry] of batch.entries()) {
                const text = texts[index];
                if (text === undefined) leftOut.push(nameOf(entry));
                else {
                    files.set(nameOf(entry), text);
                    bytes += Buffer.byteLength(text);
                }
            }
            if (bytes > maxBytes) return { status: 'too-large' };
        }
        return { status: 'read', files, leftOut: leftOut.sort() };
    }

    async textOf(repository: OpenedRepository, id: string): Promise<string | undefined> {
        const { content, encoding } = await this.apiOf(repository).get<Blob>(`/git/blobs/${id}`);
        const bytes = Buffer.from(content, encoding === 'base64' ? 'base64' : 'utf8');
        // What a workspace keeps: valid UTF-8, without the zero byte PostgreSQL refuses in a text.
        return bytes.includes(0) || !isUtf8(bytes) ? undefined : bytes.toString('utf8');
    }

    async write(repository: OpenedRepository, backup: { branch: string; isNew: boolean; commit: BackupCommit; message: string }): Promise<void> {
        const api = this.apiOf(repository);
        const { baseTree, parents, changes } = backup.commit;
        const tree = await api.send<Tree>('POST', '/git/trees', {
            base_tree: baseTree,
            tree: [
                ...[...changes.written].map(([path, content]) => ({ path, ...(isExecutableFile(content) ? EXECUTABLE_FILE : FILE), content })),
                ...changes.removed.map(path => ({ path, ...FILE, sha: null }))
            ]
        });
        const { sha } = await api.send<{ sha: string }>('POST', '/git/commits', { message: backup.message, tree: tree.sha, parents });
        if (backup.isNew) await api.send('POST', '/git/refs', { ref: `refs/heads/${backup.branch}`, sha });
        else await api.send('PATCH', `/git/refs/heads/${backup.branch}`, { sha, force: false });
    }

    async openPullRequest(repository: OpenedRepository, request: { branch: string; into: string; title: string; body: string }): Promise<string> {
        const { branch: head, into: base, title, body } = request;
        return (await this.apiOf(repository).send<Pull>('POST', '/pulls', { head, base, title, body })).html_url;
    }

    private apiOf(repository: OpenedRepository): GitHubApi {
        return new GitHubApi(repository, this.timeoutMs);
    }
}

const pullRequestOf = ({ html_url: url, state, merged_at: mergedAt, body }: Pull): PullRequest => ({
    url,
    state: mergedAt === null ? state : 'merged',
    body: body ?? ''
});

const isLink = ({ mode }: TreeEntry): boolean => !mode.startsWith('100');

async function branchOf(api: GitHubApi, name: string): Promise<(Branch & { message: string }) | undefined> {
    const listed = await listedBranchOf(api, name);
    if (listed === undefined) return undefined;
    const { entries, ...branch } = listed;
    return {
        ...branch,
        files: new Map(entries.map(entry => [entry.path, entry.sha])),
        links: new Set(entries.filter(isLink).map(entry => entry.path))
    };
}

/** Every file of the branch, whatever its folder; undefined without such a branch. */
async function listedBranchOf(api: GitHubApi, name: string): Promise<ListedBranch | undefined> {
    const path = name.split('/').map(encodeURIComponent).join('/');
    const reference = await api.find<Reference>(`/git/ref/heads/${path}`);
    if (reference === undefined) return undefined;
    const commit = reference.object.sha;
    const { tree, message } = await api.get<Commit>(`/git/commits/${commit}`);
    const listed = await api.get<Tree>(`/git/trees/${tree.sha}?recursive=1`);
    // Part of the files unseen, the backup could take the folder of another agent.
    if (listed.truncated) throw new RepositoryFailure('le dépôt contient trop de fichiers pour y chercher un agent');
    return { commit, tree: tree.sha, message, entries: listed.tree.filter(entry => entry.type !== 'tree') };
}
