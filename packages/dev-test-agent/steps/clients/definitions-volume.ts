import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';

// The volume factory-api keeps the drafts and the ready marks in, mounted in the test container.
const definitionsDir = process.env.DEFINITIONS_DIR;

/** Forgets every draft and every ready agent, and the published versions. */
export async function emptyDefinitions(): Promise<void> {
    if (definitionsDir === undefined) throw new Error('DEFINITIONS_DIR missing: the definitions volume must be mounted to reset the factory');
    const entries = await readdir(definitionsDir);
    await Promise.all(entries.map(entry => rm(join(definitionsDir, entry), { recursive: true, force: true })));
}

/** The YAML of every definition the factory keeps, draft or ready: one file per agent, in its own folder. */
export async function readDefinitions(): Promise<string[]> {
    if (definitionsDir === undefined) throw new Error('DEFINITIONS_DIR missing: the definitions volume must be mounted to read the definitions');
    const files = await readdir(definitionsDir, { recursive: true });
    return Promise.all(files.filter(file => file.endsWith('.yaml')).map(file => readFile(join(definitionsDir, file), 'utf8')));
}

/** Every file the factory keeps in its volume, whatever it holds: workspaces, ready marks, evaluations. */
export async function readAllFactoryFiles(): Promise<string[]> {
    if (definitionsDir === undefined) throw new Error('DEFINITIONS_DIR missing: the definitions volume must be mounted to read the factory files');
    const entries = await readdir(definitionsDir, { recursive: true, withFileTypes: true });
    return Promise.all(entries.filter(entry => entry.isFile()).map(entry => readFile(join(entry.parentPath, entry.name), 'utf8')));
}

/** The definition in a published version, found as a deployer finds it: from the reference and the digest it is given. */
export async function readVersion(version: { reference: string; digest: string }, agent: string): Promise<string> {
    if (definitionsDir === undefined) throw new Error('DEFINITIONS_DIR missing: the definitions volume must be mounted to read the versions');
    return readFile(join(definitionsDir, '.versions', version.reference, version.digest.replace('sha256:', ''), `${agent}.yaml`), 'utf8');
}
