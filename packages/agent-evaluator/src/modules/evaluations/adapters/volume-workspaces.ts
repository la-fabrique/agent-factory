import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Workspaces } from '../application/ports.ts';

// The factory's definitions volume, read-only: the workspace <reference>/ holds the definition <reference>.yaml.
export class VolumeWorkspaces implements Workspaces {
    private readonly dir: string;

    constructor(dir: string) {
        this.dir = dir;
    }

    async definitionOf(reference: string): Promise<string | undefined> {
        return readFile(this.definitionPathOf(reference), 'utf8').catch(() => undefined);
    }

    definitionPathOf(reference: string): string {
        return join(this.dir, reference, `${reference}.yaml`);
    }
}
