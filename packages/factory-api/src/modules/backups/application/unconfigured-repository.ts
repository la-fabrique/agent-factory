import type { BackupRepositoryStorage } from './ports.ts';

/** Why Paul cannot use a repository no platform administrator configured under this name. */
export async function unconfiguredReason(repositories: BackupRepositoryStorage, name: string): Promise<string> {
    const isNoneConfigured = (await repositories.list()).length === 0;
    return isNoneConfigured
        ? "aucun dépôt de sauvegarde n'est configuré : demandez à un administrateur de la plateforme"
        : `le dépôt « ${name} » n'est pas configuré pour les sauvegardes`;
}
