import { useState } from 'react';
import { type LoadedAgent, loadAgent } from '../../../shared/api/backups.ts';
import { messageOf } from '../../../shared/model/message-of.ts';

type LoadingStep =
    /** refusal: why the last attempt kept nothing. */
    { status: 'to-fill'; refusal?: string } | { status: 'copying' } | { status: 'done'; loaded: LoadedAgent };

/** The loading of an agent from a repository: nothing is kept in the factory unless the whole agent is accepted. */
export function useLoading(proposed: string, onLoaded?: () => void) {
    const [repository, setRepository] = useState(proposed);
    const [folder, setFolder] = useState('');
    const [branch, setBranch] = useState('');
    const [step, setStep] = useState<LoadingStep>({ status: 'to-fill' });

    async function load(): Promise<void> {
        setStep({ status: 'copying' });
        try {
            setStep({ status: 'done', loaded: await loadAgent({ repository, folder, branch }) });
            onLoaded?.();
        } catch (e) {
            setStep({ status: 'to-fill', refusal: messageOf(e) });
        }
    }

    return { repository, chooseRepository: setRepository, folder, changeFolder: setFolder, branch, changeBranch: setBranch, step, load };
}
