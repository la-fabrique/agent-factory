import { Button } from 'core-ui/primitives/button';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingDialog } from './loading-dialog.tsx';

/** repositories: those a platform administrator configured, at least one. Paul gives no address of his own. */
export function LoadAgent({ repositories }: { repositories: string[] }) {
    const { t } = useTranslation();
    const [isAsking, setIsAsking] = useState(false);
    const [proposed] = repositories;
    if (proposed === undefined) return null;
    return (
        <>
            <Button type="button" onClick={() => setIsAsking(true)}>
                {t('loading.ask')}
            </Button>
            {isAsking && <LoadingDialog repositories={repositories} proposed={proposed} onClose={() => setIsAsking(false)} />}
        </>
    );
}
