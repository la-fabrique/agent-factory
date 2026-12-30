import type { Json } from '../../../shared/json.ts';
import { isJsonObject } from '../../../shared/json.ts';
import { isSlugName, SLUG_NAME_RULE } from '../../../shared/slug.ts';

const HOST_KINDS = ['github'] as const;

export type GitHostKind = (typeof HOST_KINDS)[number];

/** A repository agents are backed up to, by the name Paul reads. */
export type BackupRepository = { name: string; host: GitHostKind; address: string };

const OWNER_AND_REPOSITORY = /^\/[\w.-]+\/[\w.-]+$/;

/** The repository a platform administrator declares under this name, or why it cannot be. */
export function repositoryOf(name: string, declared: Json | undefined): { ok: true; repository: BackupRepository } | { ok: false; reason: string } {
    // The name is also that of the repository's entry in the vault.
    if (!isSlugName(name)) return { ok: false, reason: `nom de dépôt invalide « ${name} » : ${SLUG_NAME_RULE}` };
    if (!isJsonObject(declared)) return { ok: false, reason: 'dépôt attendu : { "host": "github", "address": "https://…" }' };
    const host = HOST_KINDS.find(kind => kind === declared.host);
    if (host === undefined) return { ok: false, reason: `hébergeur git inconnu : ${HOST_KINDS.join(', ')} attendu` };
    const address = typeof declared.address === 'string' ? repositoryAddressOf(declared.address) : undefined;
    if (address === undefined)
        return { ok: false, reason: 'adresse de dépôt invalide : https://<hébergeur>/<propriétaire>/<dépôt> attendu, sans identifiant ni mot de passe' };
    return { ok: true, repository: { name, host, address } };
}

/** The address as the factory keeps it, whatever the way it was typed; undefined when it is not the one of a repository. */
export function repositoryAddressOf(declared: string): string | undefined {
    const url = URL.canParse(declared.trim()) ? new URL(declared.trim()) : undefined;
    if (url?.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') return undefined;
    const path = url.pathname.replace(/\/$/, '').replace(/\.git$/, '');
    return OWNER_AND_REPOSITORY.test(path) ? `${url.origin}${path}` : undefined;
}
