import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { EvaluationStore } from '../application/ports.ts';

// One folder per agent uid. The agent's name sits beside its examples, so that a name taken again by another agent
// finds the folders to forget.
const NAME_FILE = 'agent';
const CASES_DIR = 'cases';
const RESULTS_DIR = 'results';
const CASE_EXTENSION = '.json';
const LAST_EVALUATION = 'last.summary';
const SUMMARY_EXTENSION = '.summary';
// The factory's uids are UUIDs: anything else could leave the volume.
const UID_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

export class VolumeEvaluations implements EvaluationStore {
    private readonly dir: string;

    constructor(dir: string) {
        this.dir = dir;
    }

    async examples(uid: string): Promise<Map<string, string>> {
        const dir = join(this.agentDir(uid), CASES_DIR);
        const files = (await readdir(dir).catch(() => [])).filter(file => file.endsWith(CASE_EXTENSION)).sort();
        const examples = new Map<string, string>();
        for (const file of files) {
            const content = await readIfAny(join(dir, file));
            if (content !== undefined) examples.set(file.slice(0, -CASE_EXTENSION.length), content);
        }
        return examples;
    }

    async writeExample(agent: { name: string; uid: string }, id: string, content: string): Promise<void> {
        const dir = join(this.agentDir(agent.uid), CASES_DIR);
        await mkdir(dir, { recursive: true });
        await writeFile(join(this.agentDir(agent.uid), NAME_FILE), agent.name, 'utf8');
        await writeFile(join(dir, `${id}${CASE_EXTENSION}`), content, 'utf8');
    }

    lastEvaluation(uid: string): Promise<string | undefined> {
        return readIfAny(join(this.agentDir(uid), RESULTS_DIR, LAST_EVALUATION));
    }

    // The report is written first: a summary always has its report beside it.
    async writeEvaluation(uid: string, summary: string, report: string): Promise<void> {
        const dir = join(this.agentDir(uid), RESULTS_DIR);
        await mkdir(dir, { recursive: true });
        const id = new Date().toISOString().replaceAll(':', '-');
        await writeFile(join(dir, `${id}.json`), report, 'utf8');
        await writeFile(join(dir, `${id}${SUMMARY_EXTENSION}`), summary, 'utf8');
        await writeFile(join(dir, LAST_EVALUATION), summary, 'utf8');
    }

    // Ids are timestamps: sorted backwards, the latest comes first.
    async evaluations(uid: string): Promise<{ id: string; summary: string }[]> {
        const dir = join(this.agentDir(uid), RESULTS_DIR);
        const ids = (await readdir(dir).catch(() => []))
            .filter(file => file.endsWith(SUMMARY_EXTENSION) && file !== LAST_EVALUATION)
            .map(file => file.slice(0, -SUMMARY_EXTENSION.length))
            .sort()
            .reverse();
        const kept = await Promise.all(ids.map(async id => ({ id, summary: await readIfAny(join(dir, `${id}${SUMMARY_EXTENSION}`)) })));
        return kept.flatMap(({ id, summary }) => (summary === undefined ? [] : [{ id, summary }]));
    }

    async forgetOthers(name: string, uid?: string): Promise<void> {
        const entries = await readdir(this.dir, { withFileTypes: true }).catch(() => []);
        for (const entry of entries) {
            if (!entry.isDirectory() || entry.name === uid) continue;
            if ((await readIfAny(join(this.dir, entry.name, NAME_FILE))) === name) await rm(join(this.dir, entry.name), { recursive: true, force: true });
        }
    }

    private agentDir(uid: string): string {
        if (!UID_PATTERN.test(uid)) throw new Error(`uid d'agent invalide « ${uid} »`);
        return join(this.dir, uid);
    }
}

// A folder at the file's path reads as no file, like a missing one.
const readIfAny = (path: string): Promise<string | undefined> => readFile(path, 'utf8').catch(() => undefined);
