import type { Json } from '../../../shared/json.ts';
import { isJsonObject } from '../../../shared/json.ts';

const HOST_KINDS = ['github'] as const;

export type GitHostKind = (typeof HOST_KINDS)[number];

/** A repository agents are backed up to, by the name Paul reads. */
export type BackupRepository = { name: string; host: GitHostKind; address: string };

// The name is also that of the repository's entry in the vault: no path may get through.
const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;
const OWNER_AND_REPOSITORY = /^\/[\w.-]+\/[\w.-]+$/;

export const isRepositoryName = (name: string): boolean => NAME.test(name);

/** The repository a platform administrator declares under this name, or why it cannot be. */
export function repositoryOf(name: string, declared: Json | undefined): BackupRepository | string {
    if (!isRepositoryName(name)) return `nom de dépôt invalide « ${name} » : minuscules, chiffres et tirets, 63 caractères au plus, sans tiret au début`;
    if (!isJsonObject(declared)) return 'dépôt attendu : { "host": "github", "address": "https://…" }';
    const host = HOST_KINDS.find(kind => kind === declared.host);
    if (host === undefined) return `hébergeur git inconnu : ${HOST_KINDS.join(', ')} attendu`;
    const address = typeof declared.address === 'string' ? addressOf(declared.address) : undefined;
    if (address === undefined) return 'adresse de dépôt invalide : https://<hébergeur>/<propriétaire>/<dépôt> attendu, sans identifiant ni mot de passe';
    return { name, host, address };
}

function addressOf(declared: string): string | undefined {
    const url = URL.canParse(declared.trim()) ? new URL(declared.trim()) : undefined;
    if (url?.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '') return undefined;
    const path = url.pathname.replace(/\/$/, '').replace(/\.git$/, '');
    return OWNER_AND_REPOSITORY.test(path) ? `${url.origin}${path}` : undefined;
}
