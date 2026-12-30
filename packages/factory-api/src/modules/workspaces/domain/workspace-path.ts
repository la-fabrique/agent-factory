import { definitionPath } from './agent-name.ts';

export type PathOutcome = { ok: true; path: string } | { ok: false; reason: string };

// The components that run the agent create its files: a path no file system holds would keep it from starting. The
// whole path leaves room for the folder they create it in.
const MAX_SEGMENT_BYTES = 255;
const MAX_PATH_BYTES = 1024;

/** "evals/./leave.md" becomes "evals/leave.md"; a path that leaves the workspace or names nothing is refused. */
export function workspacePathOf(requested: string): PathOutcome {
    if (requested.startsWith('/') || requested.includes('\\')) return outside(requested);
    const segments: string[] = [];
    for (const segment of requested.split('/')) {
        if (segment === '' || segment === '.') continue;
        if (segment === '..') {
            if (segments.pop() === undefined) return outside(requested);
            continue;
        }
        segments.push(segment);
    }
    if (segments.length === 0) return { ok: false, reason: `chemin de fichier vide ou invalide : « ${requested} »` };
    const path = segments.join('/');
    if (segments.some(segment => Buffer.byteLength(segment) > MAX_SEGMENT_BYTES) || Buffer.byteLength(path) > MAX_PATH_BYTES) {
        return {
            ok: false,
            reason: `chemin de fichier trop long : ${MAX_SEGMENT_BYTES} octets au plus par nom de fichier ou de dossier, ${MAX_PATH_BYTES} au total`
        };
    }
    return { ok: true, path };
}

// The definition is checked before it is kept: written as a plain file, it would bypass the checks.
export function fileTheAssistantMayWrite(agent: string, requested: string): PathOutcome {
    const outcome = workspacePathOf(requested);
    if (outcome.ok && outcome.path === definitionPath(agent)) {
        return {
            ok: false,
            reason: `« ${outcome.path} » est la définition de l'agent : soumettez-la avec submit_agent_definition pour qu'elle soit vérifiée`
        };
    }
    return outcome;
}

/** The path of a file that would have to be a folder to hold this one; undefined without one. */
export const fileInTheWayOf = (path: string, isFile: (candidate: string) => boolean): string | undefined =>
    path
        .split('/')
        .slice(0, -1)
        .map((_, index, folders) => folders.slice(0, index + 1).join('/'))
        .find(isFile);

export const clashReason = (path: string, other: string): string =>
    `« ${path} » ne peut pas être écrit à côté de « ${other} » : un même nom ne peut pas être à la fois un fichier et un dossier`;

const outside = (requested: string): PathOutcome => ({
    ok: false,
    reason: `le fichier « ${requested} » est hors du workspace de l'agent : seul un chemin relatif à l'intérieur est admis`
});
