import type { WorkspaceStorage } from '../src/modules/workspaces/index.ts';
import { digestOf } from '../src/shared/digest.ts';

// In-memory storage: one map of files per workspace.
export function inMemoryStorage(): WorkspaceStorage & {
    workspaces: Map<string, Map<string, string>>;
    versions: Map<string, Map<string, string>>;
} {
    const workspaces = new Map<string, Map<string, string>>();
    const versions = new Map<string, Map<string, string>>();
    const marks = new Map<string, string>();
    const deleted = new Set<string>();
    const evaluations = new Map<string, string>();
    const uids = new Map<string, string>();
    let lastUid = 0;
    const workspace = (name: string) => workspaces.get(name) ?? workspaces.set(name, new Map()).get(name) ?? new Map();
    return {
        workspaces,
        versions,
        names: async () => [...workspaces.keys()],
        create: async (name, files) => {
            if (workspaces.has(name)) return false;
            workspaces.set(name, new Map(files));
            deleted.delete(name);
            uids.set(name, `uid-${++lastUid}`);
            return true;
        },
        uidOf: async name => {
            if (!workspaces.has(name)) return undefined;
            return uids.get(name);
        },
        files: async name => (workspaces.has(name) ? [...workspace(name).keys()] : undefined),
        contents: async name => (workspaces.has(name) ? new Map(workspace(name)) : undefined),
        read: async (name, path) => workspaces.get(name)?.get(path),
        write: async (name, path, content) => {
            if (deleted.has(name)) return { status: 'deleted' };
            if (!uids.has(name)) uids.set(name, `uid-${++lastUid}`);
            workspace(name).set(path, content);
            return { status: 'written' };
        },
        readyDigestOf: async name => marks.get(name),
        markReady: async (name, digest) => {
            marks.set(name, digest);
        },
        eraseReady: async name => {
            marks.delete(name);
        },
        freezeVersion: async (name, declared, leftOut) => {
            const copy = new Map([...workspace(name)].filter(([path]) => !leftOut.includes(path)));
            const definition = copy.get(declared.path);
            if (definition === undefined || digestOf(definition) !== declared.digest) return undefined;
            const digest = digestOf(JSON.stringify([...copy].sort(([a], [b]) => a.localeCompare(b))));
            versions.set(`${name}/${digest}`, copy);
            return digest;
        },
        delete: async name => {
            for (const key of [...versions.keys()]) if (key.startsWith(`${name}/`)) versions.delete(key);
            deleted.add(name);
            marks.delete(name);
            uids.delete(name);
            workspaces.delete(name);
            evaluations.delete(name);
        },
        isDeleted: async name => deleted.has(name),
        lastEvaluation: async name => evaluations.get(name),
        writeEvaluation: async (name, result) => {
            evaluations.set(name, result);
        }
    };
}
