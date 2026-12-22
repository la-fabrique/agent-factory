import { createHash, randomUUID } from 'node:crypto';
import { cp, link, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { digestOf } from '../../../shared/digest.ts';
import type { DeclaredDefinition, WorkspaceStorage } from '../application/ports.ts';
import { EVALUATIONS_DIR, workspaceDir } from '../domain/agent-name.ts';

// Outside every agent's own folder, the only part of the volume a published agent mounts: an agent never sees the
// marks. No agent name starts with a dot.
const READY_DIR = '.ready';
// Kept outside the workspaces too, so that a name deleted then given again starts from an empty workspace.
const DELETED_DIR = '.deleted';
// Outside the workspaces as well: an agent cannot change the uid that the bricks outside the factory know it by.
const UIDS_DIR = '.uids';
// Each published version, frozen outside the workspaces: the published agent mounts its version, never the live draft.
const VERSIONS_DIR = '.versions';
const LAST_EVALUATION = 'result.json';

// Names and paths are checked before they get here: they cannot leave the volume.
export class VolumeWorkspaces implements WorkspaceStorage {
    private readonly dir: string;

    constructor(dir: string) {
        this.dir = dir;
    }

    async names(): Promise<string[]> {
        const entries = await readdir(this.dir, { withFileTypes: true }).catch(() => []);
        return entries.filter(entry => entry.isDirectory() && !entry.name.startsWith('.')).map(entry => entry.name);
    }

    async create(name: string): Promise<boolean> {
        await mkdir(this.dir, { recursive: true });
        try {
            await mkdir(this.workspace(name));
            await rm(this.deletedMark(name), { force: true });
            // Always a fresh uid: a uid file left by a deletion that raced a read must not pass to the new agent.
            await this.writeUid(name, (tmp, file) => rename(tmp, file));
            return true;
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
            throw error;
        }
    }

    // An agent kept from before uids existed, or saved without a start, gets its uid on first read. The uid is written
    // whole in a temporary file then linked into place: link fails if the file exists, so two first reads at once
    // agree on one uid, and no reader ever sees a half-written one.
    async uidOf(name: string): Promise<string | undefined> {
        if (!(await stat(this.workspace(name)).catch(undefinedIfMissing))?.isDirectory()) return undefined;
        const known = await this.keptUid(name);
        if (known) return known;
        await this.writeUid(name, (tmp, file) =>
            link(tmp, file).catch(async (error: NodeJS.ErrnoException) => {
                if (error.code !== 'EEXIST') throw error;
                // An empty file left by a crash is no uid: replace it.
                if (!(await this.keptUid(name))) await rename(tmp, file);
            })
        );
        return this.keptUid(name);
    }

    // A uid file that cannot be read now must neither pass for a deleted agent nor be replaced by a new uid.
    private keptUid(name: string): Promise<string | undefined> {
        return readFile(this.uidFile(name), 'utf8').catch(undefinedIfMissing);
    }

    private async writeUid(name: string, place: (tmp: string, file: string) => Promise<void>): Promise<void> {
        await mkdir(join(this.dir, UIDS_DIR), { recursive: true });
        const tmp = join(this.dir, UIDS_DIR, `.${name}.${randomUUID()}`);
        await writeFile(tmp, randomUUID(), 'utf8');
        try {
            await place(tmp, this.uidFile(name));
        } finally {
            await rm(tmp, { force: true });
        }
    }

    async files(name: string): Promise<string[] | undefined> {
        const root = this.workspace(name);
        if (!(await stat(root).catch(() => undefined))?.isDirectory()) return undefined;
        return filesIn(root);
    }

    read(name: string, path: string): Promise<string | undefined> {
        return readIfAny(join(this.workspace(name), path));
    }

    async write(name: string, path: string, content: string): Promise<void> {
        const file = join(this.workspace(name), path);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, content, 'utf8');
    }

    readyDigestOf(name: string): Promise<string | undefined> {
        return readIfAny(join(this.dir, READY_DIR, name));
    }

    async markReady(name: string, digest: string): Promise<void> {
        await mkdir(join(this.dir, READY_DIR), { recursive: true });
        await writeFile(join(this.dir, READY_DIR, name), digest, 'utf8');
    }

    async eraseReady(name: string): Promise<void> {
        await rm(join(this.dir, READY_DIR, name), { force: true });
    }

    // Everything is read from a private copy, never from the workspace the assistant keeps writing: what is checked
    // and named is what the agent will mount. The copy is renamed into place whole, so the deployer never mounts a
    // half-copied version.
    async freezeVersion(name: string, declared: DeclaredDefinition, leftOut: string[]): Promise<string | undefined> {
        const versions = join(this.dir, VERSIONS_DIR, name);
        const copy = join(versions, `.${randomUUID()}`);
        try {
            const workspace = this.workspace(name);
            await cp(workspace, copy, { recursive: true, filter: source => !leftOut.includes(relative(workspace, source)) });
            const definition = await readIfAny(join(copy, declared.path));
            if (definition === undefined || digestOf(definition) !== declared.digest) return undefined;
            const digest = await contentDigestOf(copy);
            const version = join(versions, digest);
            await rename(copy, version).catch(async (error: NodeJS.ErrnoException) => {
                // A folder of that name holds the same content: an earlier publication of the same files.
                if (!(await stat(version).catch(() => undefined))) throw error;
            });
            return digest;
        } finally {
            await rm(copy, { recursive: true, force: true });
        }
    }

    // The mark comes first: an assistant writing meanwhile is told the agent was deleted, not that it was never started.
    // The uid goes last: a deletion cut short leaves the agent with its uid, so the bricks outside the factory can still
    // clean up what they keep under it.
    async delete(name: string): Promise<void> {
        await mkdir(join(this.dir, DELETED_DIR), { recursive: true });
        await writeFile(this.deletedMark(name), '', 'utf8');
        await this.eraseReady(name);
        await rm(join(this.dir, EVALUATIONS_DIR, name), { recursive: true, force: true });
        await rm(this.workspace(name), { recursive: true, force: true });
        await rm(join(this.dir, VERSIONS_DIR, name), { recursive: true, force: true });
        await rm(this.uidFile(name), { force: true });
    }

    lastEvaluation(name: string): Promise<string | undefined> {
        return readIfAny(join(this.evaluations(name), LAST_EVALUATION));
    }

    async writeEvaluation(name: string, result: string): Promise<void> {
        await mkdir(this.evaluations(name), { recursive: true });
        await writeFile(join(this.evaluations(name), LAST_EVALUATION), result, 'utf8');
    }

    private evaluations(name: string): string {
        return join(this.dir, EVALUATIONS_DIR, name);
    }

    async isDeleted(name: string): Promise<boolean> {
        return (await stat(this.deletedMark(name)).catch(() => undefined)) !== undefined;
    }

    private uidFile(name: string): string {
        return join(this.dir, UIDS_DIR, name);
    }

    private deletedMark(name: string): string {
        return join(this.dir, DELETED_DIR, name);
    }

    private workspace(name: string): string {
        return join(this.dir, workspaceDir(name));
    }
}

// A folder at the file's path reads as no file, like a missing one.
const readIfAny = (path: string): Promise<string | undefined> => readFile(path, 'utf8').catch(() => undefined);

function undefinedIfMissing(error: NodeJS.ErrnoException): undefined {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
}

// Each file counts by its path, its size and its bytes: two folders share a digest only with the same files.
async function contentDigestOf(root: string): Promise<string> {
    const hash = createHash('sha256');
    for (const path of (await filesIn(root)).sort()) {
        const content = await readFile(join(root, path));
        hash.update(`${path}\0${content.length}\0`).update(content);
    }
    return hash.digest('hex');
}

async function filesIn(root: string): Promise<string[]> {
    const entries = await readdir(root, { recursive: true, withFileTypes: true });
    return entries.filter(entry => entry.isFile()).map(entry => relative(root, join(entry.parentPath, entry.name)));
}
