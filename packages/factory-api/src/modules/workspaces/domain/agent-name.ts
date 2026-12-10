import { slugOf } from '../../../shared/slug.ts';

// Used as a folder name in the storage and as the agent's name in the registry: no path or special character may get
// through.
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
const MAX_LENGTH = 63;

export const isValidAgentName = (name: string): boolean => NAME.test(name);

export const AGENT_NAME_RULE = 'minuscules, chiffres et tirets, 63 caractères au plus, sans tiret au début';

// Starting it again behind the user's back would bring back an agent they chose to delete.
export const deletedAgentReason = (name: string): string =>
    `l'agent « ${name} » a été supprimé dans la factory : dites-le à l'utilisateur et demandez-lui s'il veut recommencer un agent, et sous quel nom`;

/** "Congés RH" becomes "conges-rh"; undefined when nothing readable is left. */
export function normalizeAgentName(requested: string): string | undefined {
    const name = slugOf(requested, MAX_LENGTH);
    return isValidAgentName(name) ? name : undefined;
}

/** The first of "support-rh-2", "support-rh-3"… that is not taken. */
export function freeNameFor(name: string, isTaken: (candidate: string) => boolean): string {
    for (let index = 2; ; index++) {
        const suffix = `-${index}`;
        const candidate = `${name.slice(0, MAX_LENGTH - suffix.length).replace(/-+$/, '')}${suffix}`;
        if (!isTaken(candidate)) return candidate;
    }
}

// One folder per agent: a published agent mounts only its own, never the workspaces of the others.
export const workspaceDir = (name: string): string => name;

/** The definition's path inside the agent's workspace: Docker Agent runs it under this name. */
export const definitionPath = (name: string): string => `${name}.yaml`;

// Beside the workspaces, never in them: a published or evaluated agent mounts only its own folder, so it cannot read
// what its answers must say. No agent name starts with a dot.
export const EVALUATIONS_DIR = '.evaluations';
/** The folder Docker Agent's eval reads the cases from, relative to the volume. */
export const examplesDir = (name: string): string => `${EVALUATIONS_DIR}/${name}/cases`;
