import { EmptyState, Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Button } from 'core-ui/primitives/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { TextLink } from 'core-ui/TextLink';
import { FolderGit2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { BackupRepository } from '../../../shared/api/backups.ts';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { useReport } from '../../../shared/ui/use-report.ts';
import { useBackupRepositories } from '../model/use-backup-repositories.ts';
import { ConfigureRepositoryForm } from './configure-repository-form.tsx';

/** For a platform administrator: the repositories agents may be backed up to. */
export function BackupRepositoriesPage() {
    const { t } = useTranslation();
    const { list, configure, withdraw } = useBackupRepositories();
    const report = useReport();
    async function configureOne(repository: BackupRepository): Promise<boolean> {
        const refusal = await configure(repository);
        report(refusal, { done: t('backupRepositories.configured', { name: repository.name }), refused: t('backupRepositories.configureFailed') });
        return refusal === undefined;
    }
    async function withdrawOne(name: string) {
        report(await withdraw(name), { done: t('backupRepositories.withdrawn', { name }), refused: t('backupRepositories.withdrawFailed') });
    }
    return (
        <PageBody>
            <PageHeading title={t('backupRepositories.title')} lead={t('backupRepositories.lead')} />
            {list.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {list.status === 'unavailable' && <Unavailable title={t('backupRepositories.unavailable')} reason={list.reason} onRetry={list.retry} />}
            {list.status === 'listed' && list.repositories.length === 0 && <EmptyState size="sm" icon={<FolderGit2 />} title={t('backupRepositories.none')} />}
            {list.status === 'listed' && list.repositories.length > 0 && (
                <RepositoriesTable repositories={list.repositories} onWithdraw={name => void withdrawOne(name)} />
            )}
            <ConfigureRepositoryForm onConfigure={configureOne} />
        </PageBody>
    );
}

function RepositoriesTable({ repositories, onWithdraw }: { repositories: BackupRepository[]; onWithdraw: (name: string) => void }) {
    const { t } = useTranslation();
    return (
        <Table aria-label={t('backupRepositories.title')}>
            <TableHeader>
                <TableRow>
                    <TableHead>{t('backupRepositories.name')}</TableHead>
                    <TableHead>{t('backupRepositories.address')}</TableHead>
                    <TableHead />
                </TableRow>
            </TableHeader>
            <TableBody>
                {repositories.map(({ name, address }) => (
                    <TableRow key={name} data-backup-repository={name}>
                        <TableCell className="font-medium">{name}</TableCell>
                        <TableCell>
                            <TextLink external newTabLabel={t('feedback.newTab')} href={address}>
                                {address}
                            </TextLink>
                        </TableCell>
                        <TableCell className="text-end">
                            <Button
                                variant="outline"
                                size="sm"
                                type="button"
                                aria-label={t('backupRepositories.withdrawNamed', { name })}
                                onClick={() => onWithdraw(name)}
                            >
                                {t('backupRepositories.withdraw')}
                            </Button>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
