import { createHash } from 'node:crypto';
import { agentAmong, type BranchFiles, folderOf, foldersHolding, occupiedReason } from './backup-folder.ts';

/** tree: the id of the tree of its commit. */
export type Branch = { commit: string; tree: string; files: BranchFiles };

/** The repository as a backup of the agent finds it. pullRequest: the address of the open one, undefined without one. */
export type RepositoryState = { defaultBranch: Branch & { name: string }; backupBranch?: Branch & { message: string }; pullRequest?: string };

/** The agent to back up: its files by path in the workspace, definition being the path of its definition there. */
type AgentToBackUp = { definition: string; files: ReadonlyMap<string, string> };

export type FolderChanges = { written: Map<string, string>; removed: string[] };

/** The commit a backup adds: the tree baseTree with the changes, after the parents. */
export type BackupCommit = { baseTree: string; parents: string[]; changes: FolderChanges };

type BackupPlan = { status: 'planned'; commit: BackupCommit } | { status: 'up-to-date' } | { status: 'refused'; reason: string };

export const backupBranchOf = (agent: string): string => `backup/${agent}`;

const RECORDED_FOLDER = /^Backup-Folder: (.+)$/m;

/** Records the folder on the branch: an agent still being described has no definition to be found by. */
export const commitMessageOf = (text: string, folder: string): string => `${text}\n\nBackup-Folder: ${folder}`;

function recordedFolderOf({ backupBranch }: RepositoryState): string | undefined {
    const recorded = folderOf(RECORDED_FOLDER.exec(backupBranch?.message ?? '')?.[1] ?? '');
    return recorded.ok ? recorded.folder : undefined;
}

/** Where the repository holds the agent: undefined when it does not; refused when a backup cannot tell or go there. */
export function heldFolderOf(state: RepositoryState, definition: string): { ok: true; folder?: string } | { ok: false; reason: string } {
    const onDefault = foldersHolding(state.defaultBranch.files, definition);
    const onBackup = state.backupBranch === undefined ? [] : foldersHolding(state.backupBranch.files, definition);
    // Once its pull request is merged or closed, the backup branch tells where the agent was, not where it is.
    const merged = state.pullRequest === undefined && onDefault.length > 0;
    const folders = [...new Set(merged ? onDefault : [...onDefault, ...onBackup])];
    if (folders.length > 1) {
        return { ok: false, reason: `le dépôt contient l'agent dans plusieurs dossiers (${folders.map(shown).join(', ')}) : n'en gardez qu'un dans le dépôt` };
    }
    if (folders[0] === '') return { ok: false, reason: "le dépôt contient l'agent à sa racine : déplacez-le dans un dossier du dépôt" };
    return { ok: true, folder: folders[0] ?? recordedFolderOf(state) };
}

/** What makes the folder equal to the workspace. */
export function planBackup(state: RepositoryState, folder: string, agent: AgentToBackUp): BackupPlan {
    const { base, parents } = startOf(state);
    const isOwn = base.files.has(`${folder}/${agent.definition}`) || holdsOnlyTheBackup(state, base, folder);
    const occupied = isOwn ? undefined : occupiedReason(base.files, folder);
    if (occupied !== undefined) return { status: 'refused', reason: occupied };
    const changes = changesOf(base.files, folder, agent.files);
    const other = agentAmong(changes.removed);
    if (other !== undefined) {
        return { status: 'refused', reason: `le dossier « ${folder} » du dépôt contient aussi l'agent « ${other} » : séparez-les dans le dépôt` };
    }
    if (changes.written.size === 0 && changes.removed.length === 0) return { status: 'up-to-date' };
    return { status: 'planned', commit: { baseTree: base.tree, parents, changes } };
}

// Files that others added to the default branch since are not the agent's to replace.
function holdsOnlyTheBackup(state: RepositoryState, base: Branch, folder: string): boolean {
    if (recordedFolderOf(state) !== folder) return false;
    return [...base.files.keys()].filter(path => path.startsWith(`${folder}/`)).every(path => state.backupBranch?.files.has(path));
}

// Without an open pull request, the next one must show only what the default branch lacks: the branch, never rewritten,
// first takes in the default branch.
function startOf({ defaultBranch, backupBranch, pullRequest }: RepositoryState): { base: Branch; parents: string[] } {
    if (backupBranch === undefined) return { base: defaultBranch, parents: [defaultBranch.commit] };
    if (pullRequest !== undefined) return { base: backupBranch, parents: [backupBranch.commit] };
    return { base: defaultBranch, parents: [...new Set([backupBranch.commit, defaultBranch.commit])] };
}

function changesOf(kept: BranchFiles, folder: string, files: ReadonlyMap<string, string>): FolderChanges {
    const wanted = new Map([...files].map(([path, content]) => [`${folder}/${path}`, content]));
    return {
        written: new Map([...wanted].filter(([path, content]) => kept.get(path) !== blobIdOf(content))),
        removed: [...kept.keys()].filter(path => path.startsWith(`${folder}/`) && !wanted.has(path))
    };
}

/** The id git gives a file of this content. */
export function blobIdOf(content: string): string {
    const bytes = Buffer.from(content, 'utf8');
    return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

const shown = (folder: string): string => (folder === '' ? 'la racine' : `« ${folder} »`);
