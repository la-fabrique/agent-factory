import { randomUUID } from 'node:crypto';
import { link, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import type { WorkspaceStorage } from '../application/ports.ts';
import { EVALUATIONS_DIR, examplesDir, workspaceDir } from '../domain/agent-name.ts';

// Outside every agent's own folder, the only part of the volume a published agent mounts: an agent never sees the
// marks. No agent name starts with a dot.
const READY_DIR = '.ready';
// Kept outside the workspaces too, so that a name deleted then given again starts from an empty workspace.
const DELETED_DIR = '.deleted';
// Outside the workspaces as well: an agent cannot change the uid that the bricks outside the factory know it by.
const UIDS_DIR = '.uids';
// Docker Agent's eval reads every JSON file of the cases folder as one case.
const CASE_EXTENSION = '.json';
const LAST_EVALUATION = 'last.summary';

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
        if (!(await stat(this.workspace(name)).catch(() => undefined))?.isDirectory()) return undefined;
        const known = await readIfAny(this.uidFile(name));
        if (known) return known;
        await this.writeUid(name, (tmp, file) =>
            link(tmp, file).catch(async (error: NodeJS.ErrnoException) => {
                if (error.code !== 'EEXIST') throw error;
                // An empty file left by a crash is no uid: replace it.
                if (!(await readIfAny(file))) await rename(tmp, file);
            })
        );
        return readIfAny(this.uidFile(name));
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
        const entries = await readdir(root, { recursive: true, withFileTypes: true });
        return entries.filter(entry => entry.isFile()).map(entry => relative(root, join(entry.parentPath, entry.name)));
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

    // The mark comes first: an assistant writing meanwhile is told the agent was deleted, not that it was never started.
    // The uid goes last: a deletion cut short leaves the agent with its uid, so the bricks outside the factory can still
    // clean up what they keep under it.
    async delete(name: string): Promise<void> {
        await mkdir(join(this.dir, DELETED_DIR), { recursive: true });
        await writeFile(this.deletedMark(name), '', 'utf8');
        await this.eraseReady(name);
        await rm(join(this.dir, EVALUATIONS_DIR, name), { recursive: true, force: true });
        await rm(this.workspace(name), { recursive: true, force: true });
        await rm(this.uidFile(name), { force: true });
    }

    async examples(name: string): Promise<Map<string, string>> {
        const dir = join(this.dir, examplesDir(name));
        const files = (await readdir(dir).catch(() => [])).filter(file => file.endsWith(CASE_EXTENSION)).sort();
        const examples = new Map<string, string>();
        for (const file of files) {
            const content = await readIfAny(join(dir, file));
            if (content !== undefined) examples.set(file.slice(0, -CASE_EXTENSION.length), content);
        }
        return examples;
    }

    async writeExample(name: string, id: string, content: string): Promise<void> {
        const dir = join(this.dir, examplesDir(name));
        await mkdir(dir, { recursive: true });
        await writeFile(join(dir, `${id}${CASE_EXTENSION}`), content, 'utf8');
    }

    lastEvaluation(name: string): Promise<string | undefined> {
        return readIfAny(join(this.results(name), LAST_EVALUATION));
    }

    // The report is written first: a summary always has its report beside it.
    async writeEvaluation(name: string, summary: string, report: string): Promise<void> {
        const dir = this.results(name);
        await mkdir(dir, { recursive: true });
        await writeFile(join(dir, `${new Date().toISOString().replaceAll(':', '-')}.json`), report, 'utf8');
        await writeFile(join(dir, LAST_EVALUATION), summary, 'utf8');
    }

    private results(name: string): string {
        return join(this.dir, EVALUATIONS_DIR, name, 'results');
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
