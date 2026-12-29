import { useCallback, useEffect, useState } from 'react';
import { type BackupRepository, configureBackupRepository, listBackupRepositories, withdrawBackupRepository } from '../../../shared/api/backups.ts';
import { messageOf } from '../../../shared/model/message-of.ts';

export type BackupRepositoriesList =
    | { status: 'loading' }
    | { status: 'listed'; repositories: BackupRepository[] }
    | { status: 'unavailable'; reason: string; retry: () => void };

/** The configured repositories, read again after each change: those shown are always the factory's. */
export function useBackupRepositories() {
    const [list, setList] = useState<BackupRepositoriesList>({ status: 'loading' });

    const read = useCallback(async () => {
        try {
            setList({ status: 'listed', repositories: await listBackupRepositories() });
        } catch (e) {
            setList({
                status: 'unavailable',
                reason: messageOf(e),
                retry: () => {
                    setList({ status: 'loading' });
                    void read();
                }
            });
        }
    }, []);

    useEffect(() => {
        void read();
    }, [read]);

    /** Resolves to why the factory refused the change, or undefined once it is made. */
    const change = useCallback(
        async (make: () => Promise<void>): Promise<string | undefined> => {
            let refusal: string | undefined;
            try {
                await make();
            } catch (e) {
                refusal = messageOf(e);
            }
            await read();
            return refusal;
        },
        [read]
    );

    return {
        list,
        configure: (repository: BackupRepository) => change(() => configureBackupRepository(repository)),
        withdraw: (name: string) => change(() => withdrawBackupRepository(name))
    };
}
