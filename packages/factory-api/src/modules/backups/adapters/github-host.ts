import type { GitHost, OpenedRepository } from '../application/ports.ts';
import { BackupFailure } from '../domain/backup-failure.ts';
import type { BackupCommit, Branch, RepositoryState } from '../domain/backup-plan.ts';
import { GitHubApi } from './github-api.ts';

type Reference = { object: { sha: string } };
type Commit = { message: string; tree: { sha: string } };
type Tree = { sha: string; truncated: boolean; tree: { path: string; type: string; sha: string }[] };
type PullRequest = { html_url: string };

const FILE = { mode: '100644', type: 'blob' };

/** GitHub and GitHub Enterprise Server, over their REST API (https://docs.github.com/en/rest/git). */
export class GitHubHost implements GitHost {
    private readonly timeoutMs: number;

    /** timeoutMs: how long each call may last. */
    constructor(timeoutMs: number) {
        this.timeoutMs = timeoutMs;
    }

    async read(repository: OpenedRepository, branch: string): Promise<RepositoryState> {
        const api = this.apiOf(repository);
        const { default_branch: name } = await api.get<{ default_branch: string }>('');
        const open = new URLSearchParams({ state: 'open', head: `${api.owner}:${branch}`, base: name });
        const [defaultBranch, backupBranch, pullRequests] = await Promise.all([
            branchOf(api, name),
            branchOf(api, branch),
            api.get<PullRequest[]>(`/pulls?${open}`)
        ]);
        if (defaultBranch === undefined) throw new BackupFailure("le dépôt n'a pas de branche par défaut : il faut y créer un premier fichier");
        const { commit, files } = defaultBranch;
        return { defaultBranch: { name, commit, files }, backupBranch, pullRequest: pullRequests[0]?.html_url };
    }

    async write(repository: OpenedRepository, backup: { branch: string; isNew: boolean; commit: BackupCommit; message: string }): Promise<void> {
        const api = this.apiOf(repository);
        const { base, parents, changes } = backup.commit;
        const { sha: baseTree } = (await api.get<Commit>(`/git/commits/${base}`)).tree;
        const tree = await api.send<Tree>('POST', '/git/trees', {
            base_tree: baseTree,
            tree: [
                ...[...changes.written].map(([path, content]) => ({ path, ...FILE, content })),
                ...changes.removed.map(path => ({ path, ...FILE, sha: null }))
            ]
        });
        const { sha } = await api.send<{ sha: string }>('POST', '/git/commits', { message: backup.message, tree: tree.sha, parents });
        if (backup.isNew) await api.send('POST', '/git/refs', { ref: `refs/heads/${backup.branch}`, sha });
        else await api.send('PATCH', `/git/refs/heads/${backup.branch}`, { sha, force: false });
    }

    async openPullRequest(repository: OpenedRepository, request: { branch: string; into: string; title: string; body: string }): Promise<string> {
        const { branch: head, into: base, title, body } = request;
        return (await this.apiOf(repository).send<PullRequest>('POST', '/pulls', { head, base, title, body })).html_url;
    }

    private apiOf(repository: OpenedRepository): GitHubApi {
        return new GitHubApi(repository, this.timeoutMs);
    }
}

async function branchOf(api: GitHubApi, name: string): Promise<(Branch & { message: string }) | undefined> {
    const path = name.split('/').map(encodeURIComponent).join('/');
    const reference = await api.find<Reference>(`/git/ref/heads/${path}`);
    if (reference === undefined) return undefined;
    const commit = reference.object.sha;
    const { tree, message } = await api.get<Commit>(`/git/commits/${commit}`);
    const listed = await api.get<Tree>(`/git/trees/${tree.sha}?recursive=1`);
    // Part of the files unseen, the backup could take the folder of another agent.
    if (listed.truncated) throw new BackupFailure('le dépôt contient trop de fichiers pour y chercher les agents');
    return { commit, message, files: new Map(listed.tree.filter(entry => entry.type !== 'tree').map(entry => [entry.path, entry.sha])) };
}
