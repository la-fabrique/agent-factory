/** The files of a branch: the git blob id of each, by path. */
export type BranchFiles = ReadonlyMap<string, string>;

type FolderOutcome = { ok: true; folder: string } | { ok: false; reason: string };

/** What a file of the repository is, once read: the definition of an agent, another text, or what no workspace holds
 * (an image, a link). Its name alone does not tell: a catalog or a test case is a YAML file too. */
export type FileNature = 'agent' | 'text' | 'other';
export type ExaminedFiles = ReadonlyMap<string, FileNature>;

// What git servers and the file systems of those who clone the repository accept.
const MAX_SEGMENT_BYTES = 255;
const MAX_FOLDER_BYTES = 1024;
const DEFINITION_NAME = /^([a-z0-9][a-z0-9-]*)\.yaml$/;

const isInside = (path: string, folder: string): boolean => folder === '' || path.startsWith(`${folder}/`);
const parentOf = (path: string): string => path.slice(0, Math.max(path.lastIndexOf('/'), 0));

/** True for a path, typed by a person, that names something inside the repository and nothing of git itself. */
export function staysInside(path: string): boolean {
    // biome-ignore lint/suspicious/noControlCharactersInRegex: git keeps such a name, but nobody could read it
    const isUnusable = /[\\\u0000-\u001f\u007f]/.test(path);
    return !isUnusable && !path.split('/').some(segment => ['', '.', '..', '.git'].includes(segment.toLowerCase()));
}

/** The folder Paul asks for, "agents/hr/" read as "agents/hr"; refused when it is the root or leaves the repository. */
export function folderOf(requested: string): FolderOutcome {
    const folder = requested.trim().replace(/\/+$/, '');
    if (folder === '') return { ok: false, reason: "indiquez un dossier du dépôt : un agent n'est pas sauvegardé à la racine" };
    const segments = folder.split('/');
    if (!staysInside(folder))
        return { ok: false, reason: `le dossier « ${requested} » n'est pas un dossier du dépôt : seul un chemin relatif à l'intérieur est admis` };
    if (segments.some(segment => Buffer.byteLength(segment) > MAX_SEGMENT_BYTES) || Buffer.byteLength(folder) > MAX_FOLDER_BYTES)
        return { ok: false, reason: `le chemin du dossier est trop long : ${MAX_SEGMENT_BYTES} octets au plus par nom, ${MAX_FOLDER_BYTES} au total` };
    return { ok: true, folder };
}

/** The files named like the definition, whatever they hold. */
export const filesNamed = (files: BranchFiles, definition: string): string[] =>
    [...files.keys()].filter(path => path === definition || path.endsWith(`/${definition}`));

/** The folders that hold the definition. One inside another is part of the agent the outer one holds. definitions: the
 * ids of the files that are a definition, since a test case or a catalog entry may bear the same name. */
export function foldersHolding(files: BranchFiles, definition: string, definitions: ReadonlySet<string>): string[] {
    const folders = filesNamed(files, definition)
        .filter(path => definitions.has(files.get(path) ?? ''))
        .map(parentOf);
    return folders.filter(folder => !folders.some(other => other !== folder && isInside(folder, other)));
}

const isAround = (path: string, folder: string): boolean => parentOf(path) !== '' && isInside(folder, parentOf(path));

/** The files that, read, may turn out to be the definition of an agent that keeps the folder from being taken. */
export const possibleAgentsAt = (files: BranchFiles, folder: string): string[] =>
    [...files.keys()].filter(path => namedBy(path) !== undefined && (isAround(path, folder) || isInside(path, folder)));

/** Why the agent cannot take a folder that does not hold it yet; undefined when nothing is there. A backup removes what
 * is in its folder and not in the workspace: it never takes a folder that holds anything. */
export function occupiedReason(files: BranchFiles, folder: string, examined: ExaminedFiles): string | undefined {
    const paths = [...files.keys()];
    const inTheWay = paths.find(path => path === folder || isInside(folder, path));
    if (inTheWay !== undefined) return `« ${inTheWay} » est un fichier du dépôt, pas un dossier : indiquez un autre dossier`;
    const around = paths.find(path => isAround(path, folder) && definedBy(path, examined) !== undefined);
    const within = paths.filter(path => isInside(path, folder));
    const other = around ?? within.find(path => definedBy(path, examined) !== undefined);
    if (other !== undefined)
        return `le dossier « ${parentOf(other)} » du dépôt contient déjà l'agent « ${definedBy(other, examined)} » : indiquez un autre dossier`;
    return within.length > 0 ? `le dossier « ${folder} » du dépôt contient déjà d'autres fichiers : indiquez un autre dossier` : undefined;
}

/** The agent whose definition would be removed with the files that left the workspace, undefined without one. */
export const agentAmong = (removed: string[], examined: ExaminedFiles): string | undefined =>
    removed.map(path => definedBy(path, examined)).find(agent => agent !== undefined);

const namedBy = (path: string): string | undefined => DEFINITION_NAME.exec(path.slice(path.lastIndexOf('/') + 1))?.[1];
const definedBy = (path: string, examined: ExaminedFiles): string | undefined => (examined.get(path) === 'agent' ? namedBy(path) : undefined);
