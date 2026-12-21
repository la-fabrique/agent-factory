import { readFile } from 'node:fs/promises';
import { type OfferedAppLink, parseAppLinks } from '../domain/app-link.ts';

/** No link without a file; an unreadable file or a faulty link is an Error, so that the start stops on it. */
export async function readAppLinksFile(path: string | undefined): Promise<OfferedAppLink[]> {
    if (!path) return [];
    try {
        return parseAppLinks(JSON.parse(await readFile(path, 'utf8')));
    } catch (error) {
        throw new Error(`${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
}
