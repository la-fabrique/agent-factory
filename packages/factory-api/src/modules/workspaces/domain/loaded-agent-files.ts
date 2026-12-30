import { definitionPath } from './agent-name.ts';
import { clashReason, fileInTheWayOf, workspacePathOf } from './workspace-path.ts';

export type LoadedFile = { path: string; content: string };

/** The content of each file of a workspace, by path relative to it. */
export type AgentFiles = ReadonlyMap<string, string>;

export type LoadedAgentFiles = { ok: true; files: AgentFiles; definition: string } | { ok: false; reason: string };

// A folder chosen by mistake, such as the one that holds every agent, must not fill the database.
export const MAX_LOADED_AGENT_BYTES = 1024 * 1024;

export const oversizedAgentReason = (agent: string): string => `l'agent « ${agent} » est trop gros : 1 Mo au plus pour l'ensemble de ses fichiers`;

/** The files of an agent handed over whole, its definition among them; one refused file refuses them all. */
export function loadedAgentFilesOf(agent: string, loaded: LoadedFile[]): LoadedAgentFiles {
    const files = new Map<string, string>();
    for (const { path: requested, content } of loaded) {
        const outcome = workspacePathOf(requested);
        if (!outcome.ok) return outcome;
        if (files.has(outcome.path)) return refused(`le fichier « ${outcome.path} » est donné deux fois`);
        files.set(outcome.path, content);
    }
    for (const path of files.keys()) {
        const inTheWay = fileInTheWayOf(path, candidate => files.has(candidate));
        if (inTheWay !== undefined) return refused(clashReason(path, inTheWay));
    }
    if (sizeOf(files) > MAX_LOADED_AGENT_BYTES) return refused(oversizedAgentReason(agent));
    const definition = files.get(definitionPath(agent));
    if (definition === undefined) return refused(`l'agent « ${agent} » n'a pas de définition : « ${definitionPath(agent)} » manque parmi ses fichiers`);
    return { ok: true, files, definition };
}

const sizeOf = (files: AgentFiles): number => [...files.values()].reduce((total, content) => total + Buffer.byteLength(content), 0);

const refused = (reason: string): LoadedAgentFiles => ({ ok: false, reason });
