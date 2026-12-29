import { useEffect, useState } from 'react';
import { type BackupDestination, type BackupDone, backUpAgent, readBackupDestination } from '../../../shared/api/backups.ts';
import { messageOf } from '../../../shared/model/message-of.ts';

export type BackupStep =
    | { status: 'reading' }
    /** refusal: why the last attempt copied nothing. */
    | { status: 'to-confirm'; destination: BackupDestination; refusal?: string }
    | { status: 'copying'; destination: BackupDestination }
    | { status: 'done'; done: BackupDone }
    | { status: 'impossible'; reason: string };

/** A backup of the agent, from where it would go to its pull request: nothing is copied before `confirm`. */
export function useBackup(agent: string, proposed: string) {
    const [repository, setRepository] = useState(proposed);
    const [folder, setFolder] = useState('');
    const [step, setStep] = useState<BackupStep>({ status: 'reading' });

    useEffect(() => {
        // Another repository may be chosen before the answer for the previous one comes.
        let isCurrent = true;
        setStep({ status: 'reading' });
        readBackupDestination(agent, repository).then(
            destination => {
                if (!isCurrent) return;
                setFolder(destination.folder);
                setStep({ status: 'to-confirm', destination });
            },
            (e: unknown) => {
                if (isCurrent) setStep({ status: 'impossible', reason: messageOf(e) });
            }
        );
        return () => {
            isCurrent = false;
        };
    }, [agent, repository]);

    async function confirm(destination: BackupDestination): Promise<void> {
        setStep({ status: 'copying', destination });
        try {
            setStep({ status: 'done', done: await backUpAgent(agent, { repository: destination.repository, folder }) });
        } catch (e) {
            setStep({ status: 'to-confirm', destination, refusal: messageOf(e) });
        }
    }

    return { repository, chooseRepository: setRepository, folder, changeFolder: setFolder, step, confirm };
}
