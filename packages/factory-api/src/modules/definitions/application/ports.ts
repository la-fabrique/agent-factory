import type { Json } from '../../../shared/json.ts';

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
