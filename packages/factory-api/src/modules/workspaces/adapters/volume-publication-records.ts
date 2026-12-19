import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PublicationRecordStorage, PublishedTool } from '../application/ports.ts';

// Beside the workspaces, outside every agent's folder and version: a published agent never sees it. No agent name
// starts with a dot.
const PUBLISHED_DIR = '.published';

type PublicationRecord = { tools: PublishedTool[]; digest?: string } | { deactivation: string };

// Names are checked before they get here: they cannot leave the volume.
export class VolumePublicationRecords implements PublicationRecordStorage {
    private readonly dir: string;

    constructor(definitionsDir: string) {
        this.dir = join(definitionsDir, PUBLISHED_DIR);
    }

    recordPublished(name: string, tools: PublishedTool[], digest?: string): Promise<void> {
        return this.write(name, digest === undefined ? { tools } : { tools, digest });
    }

    async publishedDigestOf(name: string): Promise<string | undefined> {
        const record = await this.read(name);
        return record !== undefined && 'digest' in record ? record.digest : undefined;
    }

    async published(): Promise<Map<string, PublishedTool[]>> {
        const published = new Map<string, PublishedTool[]>();
        for (const name of await readdir(this.dir).catch(() => [])) {
            const tools = await this.toolsOf(name);
            if (tools !== undefined) published.set(name, tools);
        }
        return published;
    }

    async toolsOf(name: string): Promise<PublishedTool[] | undefined> {
        const record = await this.read(name);
        return record !== undefined && 'tools' in record ? record.tools : undefined;
    }

    async isKept(name: string): Promise<boolean> {
        return (await this.read(name)) !== undefined;
    }

    recordDeactivated(name: string, reason: string): Promise<void> {
        return this.write(name, { deactivation: reason });
    }

    async deactivationOf(name: string): Promise<string | undefined> {
        const record = await this.read(name);
        return record !== undefined && 'deactivation' in record ? record.deactivation : undefined;
    }

    async forget(name: string): Promise<void> {
        await rm(join(this.dir, name), { force: true });
    }

    private async write(name: string, record: PublicationRecord): Promise<void> {
        await mkdir(this.dir, { recursive: true });
        await writeFile(join(this.dir, name), JSON.stringify(record), 'utf8');
    }

    // An unreadable record reads as none, like a missing one.
    private async read(name: string): Promise<PublicationRecord | undefined> {
        const content = await readFile(join(this.dir, name), 'utf8').catch(() => undefined);
        if (content === undefined) return undefined;
        try {
            return JSON.parse(content) as PublicationRecord;
        } catch {
            return undefined;
        }
    }
}
