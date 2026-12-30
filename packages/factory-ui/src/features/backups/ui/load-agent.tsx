import { Button } from 'core-ui/primitives/button';
import { FolderGit2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBackupRepositories } from '../model/use-backup-repositories.ts';
import { LoadingDialog } from './loading-dialog.tsx';

/** Offered only when a platform administrator configured a repository: Paul gives no address of his own. */
export function LoadAgent({ onLoaded }: { onLoaded?: () => void }) {
    const { t } = useTranslation();
    const { list } = useBackupRepositories();
    const [isAsking, setIsAsking] = useState(false);
    const [proposed] = list.status === 'listed' ? list.repositories : [];
    if (list.status !== 'listed' || proposed === undefined) return null;
    return (
        <>
            <Button variant="outline" type="button" onClick={() => setIsAsking(true)}>
                <FolderGit2 aria-hidden />
                {t('loading.ask')}
            </Button>
            {isAsking && (
                <LoadingDialog
                    repositories={list.repositories.map(({ name }) => name)}
                    proposed={proposed.name}
                    onLoaded={onLoaded}
                    onClose={() => setIsAsking(false)}
                />
            )}
        </>
    );
}
