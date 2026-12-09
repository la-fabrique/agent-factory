import { definitionPath } from './agent-name.ts';

export type PathOutcome = { ok: true; path: string } | { ok: false; reason: string };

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
    return { ok: true, path: segments.join('/') };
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

const outside = (requested: string): PathOutcome => ({
    ok: false,
    reason: `le fichier « ${requested} » est hors du workspace de l'agent : seul un chemin relatif à l'intérieur est admis`
});
