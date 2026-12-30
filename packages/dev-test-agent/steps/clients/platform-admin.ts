// Alice, who maintains the platform: she prepares the repositories of the backups on the company's git host, enters
// their access in the vault, then configures them in the factory.
import { configureBackupRepository, listBackupRepositories, withdrawBackupRepository } from './factory-backups.ts';
import { backupRepositoryAddress, createBackupRepository } from './git-host.ts';
import { accessMount } from './vault.ts';

const ALICE = 'alice';
const repositoryAccess = accessMount({ mount: 'backup-repositories', role: 'platform-admin', person: ALICE });

export const accessTo = (repository: string): string => `access-token-of-${repository}`;

export async function configureRepository(name: string): Promise<void> {
    await createBackupRepository(name, accessTo(name));
    await repositoryAccess.enter(name, { token: accessTo(name), address: backupRepositoryAddress(name) });
    const refusal = await configureBackupRepository(ALICE, name, backupRepositoryAddress(name));
    if (refusal !== undefined) throw new Error(`repository ${name} not configured: ${refusal}`);
}

/** The repository now leads to the address of another one, which the same access opens: the access entered in the
 * vault stays the one of the first address. */
export async function moveRepository(name: string, other: string): Promise<void> {
    await createBackupRepository(other, accessTo(name));
    const refusal = await configureBackupRepository(ALICE, name, backupRepositoryAddress(other));
    if (refusal !== undefined) throw new Error(`repository ${name} not moved: ${refusal}`);
}

export async function withdrawRepository(name: string): Promise<void> {
    await withdrawBackupRepository(ALICE, name);
    await repositoryAccess.remove(name);
}

export async function withdrawEveryRepository(): Promise<void> {
    for (const name of await listBackupRepositories()) await withdrawRepository(name);
}

export const removeRepositoryAccess = (): Promise<void> => repositoryAccess.removeEntered();
