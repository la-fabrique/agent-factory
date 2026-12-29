import type { Json } from '../../../shared/json.ts';
import type { AgentFiles } from '../../workspaces/index.ts';

export type Outcome<T = undefined> = { ok: true; value: T } | { ok: false; reason: string };

export interface DefinitionParser {
    parse(yaml: string): Outcome<Json>;
}

// Docker Agent loads the definition without running it: its own loader is the reference, not a copy of its types.
export interface DefinitionLoader {
    load(yaml: string): Promise<Outcome>;
}

// Only a definition that passed the checks is saved, in the agent's workspace.
export interface DefinitionStore {
    save(name: string, yaml: string): Promise<void>;
}

// Only an agent whose definition passed the checks is kept.
export interface NewAgentStore {
    /** Keeps the agent with all its files, or nothing: false when the name is taken. */
    create(name: string, files: AgentFiles): Promise<boolean>;
}

// The agents the factory keeps, and the last definition it accepted for each.
export interface AgentDrafts {
    names(): Promise<string[]>;
    draftOf(name: string): Promise<string | undefined>;
}
