import { createHash } from 'node:crypto';

export type VersionFile = { path: string; content: Buffer };

/** Each file counts by its path, its size and its bytes: two versions share a digest only with the same files. The
 * agent deployer computes it too, before it runs the version: the paths are sorted by their UTF-8 bytes, an order that
 * does not depend on a language. */
export function versionDigestOf(files: VersionFile[]): string {
    const hash = createHash('sha256');
    const sorted = [...files].sort((a, b) => Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)));
    for (const { path, content } of sorted) hash.update(`${path}\0${content.length}\0`).update(content);
    return hash.digest('hex');
}
