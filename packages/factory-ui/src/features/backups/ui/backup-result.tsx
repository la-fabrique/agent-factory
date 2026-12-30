import { TextLink } from 'core-ui/TextLink';
import { useTranslation } from 'react-i18next';
import type { BackupDone } from '../../../shared/api/backups.ts';

export function BackupResult({ done: { status, pullRequest } }: { done: BackupDone }) {
    const { t } = useTranslation();
    return (
        <div role="status" className="flex flex-col gap-2" data-backup={status}>
            <p>{t(status === 'backed-up' ? 'backup.done' : 'backup.upToDate')}</p>
            {pullRequest !== undefined && (
                <p>
                    <TextLink external newTabLabel={t('feedback.newTab')} href={pullRequest} data-role="pull-request">
                        {t('backup.openPullRequest')}
                    </TextLink>
                </p>
            )}
        </div>
    );
}
