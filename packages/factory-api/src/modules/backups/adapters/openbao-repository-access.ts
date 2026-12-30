import { callVault, type VaultAccess } from '../../../shared/vault-access.ts';
import type { RepositoryAccess } from '../application/ports.ts';
import { type BackupRepository, repositoryAddressOf } from '../domain/backup-repository.ts';
import { RepositoryFailure } from '../domain/repository-failure.ts';

const TIMEOUT_MS = 10_000;

/** One entry per repository in a version 2 key/value mount: its access under the key "token", and the address the
 * access was entered for under the key "address". */
export class OpenBaoRepositoryAccess implements RepositoryAccess {
    private readonly vault: VaultAccess;

    constructor(vault: VaultAccess) {
        this.vault = vault;
    }

    async of({ name: repository, address }: BackupRepository): Promise<string> {
        const response = await callVault(this.vault, `data/${encodeURIComponent(repository)}`, TIMEOUT_MS);
        if (response === undefined) throw new RepositoryFailure('le coffre qui garde les accès aux dépôts ne répond pas');
        if (response.status !== 404 && !response.ok)
            throw new RepositoryFailure(`le coffre qui garde les accès aux dépôts a refusé de répondre (HTTP ${response.status})`);
        const body = (await response.json().catch(() => ({}))) as { data?: { data?: { token?: unknown; address?: unknown } | null } | null };
        const entered = response.ok ? body.data?.data : undefined;
        if (typeof entered?.token !== 'string' || entered.token === '')
            throw new RepositoryFailure(
                `aucun accès n'est saisi dans le coffre pour le dépôt « ${repository} » : demandez à un administrateur de la plateforme`
            );
        if (typeof entered.address !== 'string' || repositoryAddressOf(entered.address) !== address)
            throw new RepositoryFailure(
                `l'accès saisi dans le coffre pour le dépôt « ${repository} » vaut pour une autre adresse : demandez à un administrateur de la plateforme de le saisir pour celle-ci`
            );
        return entered.token;
    }
}
