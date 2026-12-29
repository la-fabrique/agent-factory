import { isSlugName, SLUG_NAME_MAX_LENGTH as MAX_LENGTH, SLUG_NAME_RULE, slugOf } from '../../../shared/slug.ts';

// Used as a folder name where the agent runs and as the agent's name in the registry.
export const isValidAgentName = isSlugName;

export const AGENT_NAME_RULE = SLUG_NAME_RULE;

export const invalidNameReason = (name: string): string => `nom d'agent invalide « ${name} » : ${AGENT_NAME_RULE}`;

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

/** The definition's path inside the agent's workspace: Docker Agent runs it under this name. */
export const definitionPath = (name: string): string => `${name}.yaml`;
