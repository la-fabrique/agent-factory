import { createHash } from 'node:crypto';
import { agentAmong, type BranchFiles, type ExaminedFiles, filesNamed, folderOf, foldersHolding, occupiedReason, possibleAgentsAt } from './backup-folder.ts';

/** tree: the id of the tree of its commit. links: the paths that are not plain files (a link, another repository). */
export type Branch = { commit: string; tree: string; files: BranchFiles; links: ReadonlySet<string> };

/** The latest pull request of a backup branch. body: its description, which records the folder of the backup. */
export type PullRequest = { url: string; state: 'open' | 'merged' | 'closed'; body: string };

/** The repository as a backup of the agent finds it. */
export type RepositoryState = { defaultBranch: Branch & { name: string }; backupBranch?: Branch & { message: string }; pullRequest?: PullRequest };

/** The repository once the files named like the definition of the agent are read. definitions: the ids of those that
 * are a definition. */
export type ExaminedRepository = RepositoryState & { definitions: ReadonlySet<string> };

/** The agent to back up: its files by path in the workspace, definition being the path of its definition there. */
type AgentToBackUp = { definition: string; files: ReadonlyMap<string, string> };

export type FolderChanges = { written: Map<string, string>; removed: string[] };

/** The commit a backup adds: the tree baseTree with the changes, after the parents. */
export type BackupCommit = { baseTree: string; parents: string[]; changes: FolderChanges };

type BackupPlan = { status: 'planned'; commit: BackupCommit } | { status: 'up-to-date' } | { status: 'refused'; reason: string };

export const backupBranchOf = (agent: string): string => `backup/${agent}`;

/** The address of the pull request a new backup joins, undefined when a new one must be opened. */
export const openPullRequestOf = ({ pullRequest }: RepositoryState): string | undefined => (pullRequest?.state === 'open' ? pullRequest.url : undefined);

const RECORDED_FOLDER = /^Backup-Folder: (.+)$/m;
const FOREIGN_COMMIT =
    "la branche de sauvegarde de l'agent a reçu un commit qui ne vient pas de la factory : fusionnez ou fermez sa pull request, puis supprimez la branche";

/** Records the folder in the commit and in the pull request: an agent still being described has no definition to be
 * found by, and the pull request outlives its branch. */
export const recordingFolder = (text: string, folder: string): string => `${text}\n\nBackup-Folder: ${folder}`;

function recordedFolderOf({ backupBranch, pullRequest }: RepositoryState): string | undefined {
    // A pull request closed without being merged left nothing on the default branch.
    const texts = [pullRequest?.state === 'closed' ? undefined : pullRequest?.body, backupBranch?.message];
    for (const text of texts) {
        const recorded = folderOf(RECORDED_FOLDER.exec(text ?? '')?.[1] ?? '');
        if (recorded.ok) return recorded.folder;
    }
    return undefined;
}

/** The ids of the files to read before telling where the repository holds the agent: their name alone does not make
 * them its definition. */
export function definitionsToExamine({ defaultBranch, backupBranch }: RepositoryState, definition: string): string[] {
    const branches = backupBranch === undefined ? [defaultBranch] : [defaultBranch, backupBranch];
    const ids = branches.flatMap(({ files, links }) =>
        filesNamed(files, definition)
            .filter(path => !links.has(path))
            .map(path => files.get(path) ?? '')
    );
    return [...new Set(ids)];
}

/** Where the repository holds the agent: undefined when it does not; refused when a backup cannot tell or go there. */
export function heldFolderOf(state: ExaminedRepository, definition: string): { ok: true; folder?: string } | { ok: false; reason: string } {
    const onDefault = foldersHolding(state.defaultBranch.files, definition, state.definitions);
    const onBackup = state.backupBranch === undefined ? [] : foldersHolding(state.backupBranch.files, definition, state.definitions);
    // Once its pull request is merged or closed, the backup branch tells where the agent was, not where it is.
    const merged = openPullRequestOf(state) === undefined && onDefault.length > 0;
    const folders = [...new Set(merged ? onDefault : [...onDefault, ...onBackup])];
    if (folders.length > 1) {
        return { ok: false, reason: `le dépôt contient l'agent dans plusieurs dossiers (${folders.map(shown).join(', ')}) : n'en gardez qu'un dans le dépôt` };
    }
    if (folders[0] === '') return { ok: false, reason: "le dépôt contient l'agent à sa racine : déplacez-le dans un dossier du dépôt" };
    return { ok: true, folder: folders[0] ?? recordedFolderOf(state) };
}

/** The files of the repository to read before planning: what each one is decides whether the folder may be taken, and
 * what a backup removes from it. */
export function filesToExamine(state: ExaminedRepository, folder: string, agent: AgentToBackUp): { path: string; id: string }[] {
    const { base } = startOf(state);
    // A folder that is not the agent's is taken empty or not at all: nothing is removed from it.
    const paths = isOwnFolder(state, folder, agent) ? changesOf(base.files, folder, agent.files).removed : possibleAgentsAt(base.files, folder);
    return paths.filter(path => !base.links.has(path)).map(path => ({ path, id: base.files.get(path) ?? '' }));
}

/** What makes the folder hold the workspace. examined: what each of filesToExamine is. */
export function planBackup(state: ExaminedRepository, folder: string, agent: AgentToBackUp, examined: ExaminedFiles): BackupPlan {
    const { base, parents } = startOf(state);
    const occupied = isOwnFolder(state, folder, agent) ? undefined : occupiedReason(base.files, folder, examined);
    if (occupied !== undefined)
        return { status: 'refused', reason: recordedFolderOf(state) === folder && hasForeignCommit(state, folder) ? FOREIGN_COMMIT : occupied };
    const { written, removed: absent } = changesOf(base.files, folder, agent.files);
    // A workspace keeps text only: what it could never hold did not leave it, and stays in the repository.
    const removed = absent.filter(path => !base.links.has(path) && examined.get(path) !== 'other');
    const other = agentAmong(removed, examined);
    if (other !== undefined) {
        return { status: 'refused', reason: `le dossier « ${folder} » du dépôt contient aussi l'agent « ${other} » : séparez-les dans le dépôt` };
    }
    if (written.size === 0 && removed.length === 0) return { status: 'up-to-date' };
    return { status: 'planned', commit: { baseTree: base.tree, parents, changes: { written, removed } } };
}

function isOwnFolder(state: ExaminedRepository, folder: string, agent: AgentToBackUp): boolean {
    const { base } = startOf(state);
    const definition = base.files.get(`${folder}/${agent.definition}`);
    return (definition !== undefined && state.definitions.has(definition)) || holdsOnlyTheBackup(state, base, folder);
}

function holdsOnlyTheBackup(state: RepositoryState, base: Branch, folder: string): boolean {
    if (recordedFolderOf(state) !== folder) return false;
    // Its branch deleted, only the merged pull request tells that the folder is the one of the agent.
    if (state.backupBranch === undefined) return state.pullRequest?.state === 'merged';
    if (hasForeignCommit(state, folder)) return false;
    // Files that others added to the default branch since are not the agent's to replace.
    return [...base.files.keys()].filter(path => path.startsWith(`${folder}/`)).every(path => state.backupBranch?.files.has(path));
}

// A commit made by someone else, such as the default branch merged in, may have brought files of others into the
// folder: nothing then tells them from the files of the agent.
const hasForeignCommit = ({ backupBranch }: RepositoryState, folder: string): boolean =>
    backupBranch !== undefined && RECORDED_FOLDER.exec(backupBranch.message)?.[1] !== folder;

// Without an open pull request, the next one must show only what the default branch lacks: the branch, never rewritten,
// first takes in the default branch.
function startOf(state: RepositoryState): { base: Branch; parents: string[] } {
    const { defaultBranch, backupBranch } = state;
    if (backupBranch === undefined) return { base: defaultBranch, parents: [defaultBranch.commit] };
    if (openPullRequestOf(state) !== undefined) return { base: backupBranch, parents: [backupBranch.commit] };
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
