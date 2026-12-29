import { Button } from 'core-ui/primitives/button';
import { GitPullRequestArrow } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { useBackupRepositories } from '../model/use-backup-repositories.ts';
import { BackupDialog } from './backup-dialog.tsx';

/** Offered only when a platform administrator configured a repository: without one, there is nowhere to copy the agent. */
export function BackUpAgent({ agent }: { agent: string }) {
    const { t } = useTranslation();
    const { list } = useBackupRepositories();
    const [isAsking, setIsAsking] = useState(false);
    if (list.status === 'unavailable') return <Unavailable title={t('backup.unavailable')} reason={list.reason} onRetry={list.retry} />;
    if (list.status === 'loading') return null;
    const [proposed] = list.repositories;
    if (proposed === undefined) return null;
    return (
        <>
            <Button variant="outline" type="button" onClick={() => setIsAsking(true)}>
                <GitPullRequestArrow aria-hidden />
                {t('backup.ask')}
            </Button>
            {isAsking && (
                <BackupDialog
                    agent={agent}
                    repositories={list.repositories.map(({ name }) => name)}
                    proposed={proposed.name}
                    onClose={() => setIsAsking(false)}
                />
            )}
        </>
    );
}
