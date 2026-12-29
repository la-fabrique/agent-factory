import type { RepositoryAccess } from '../application/ports.ts';
import { BackupFailure } from '../domain/backup-failure.ts';

export type VaultAccess = { url: URL; token: string; mount: string };

const TIMEOUT_MS = 10_000;

/** One entry per repository in a version 2 key/value mount, its access under the key "token". */
export class OpenBaoRepositoryAccess implements RepositoryAccess {
    private readonly vault: VaultAccess;

    constructor(vault: VaultAccess) {
        this.vault = vault;
    }

    async of(repository: string): Promise<string> {
        const url = new URL(`v1/${this.vault.mount}/data/${encodeURIComponent(repository)}`, this.vault.url);
        const headers = { 'X-Vault-Token': this.vault.token };
        const response = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => undefined);
        if (response === undefined) throw new BackupFailure('le coffre qui garde les accès aux dépôts ne répond pas');
        if (response.status !== 404 && !response.ok)
            throw new BackupFailure(`le coffre qui garde les accès aux dépôts a refusé de répondre (HTTP ${response.status})`);
        const body = (await response.json().catch(() => ({}))) as { data?: { data?: { token?: unknown } | null } | null };
        const token = response.ok ? body.data?.data?.token : undefined;
        if (typeof token === 'string' && token !== '') return token;
        throw new BackupFailure(`aucun accès n'est saisi dans le coffre pour le dépôt « ${repository} » : demandez à un administrateur de la plateforme`);
    }
}
