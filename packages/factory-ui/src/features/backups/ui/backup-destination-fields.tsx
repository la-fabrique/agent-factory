import { Input } from 'core-ui/primitives/input';
import { Label } from 'core-ui/primitives/label';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { BackupDestination } from '../../../shared/api/backups.ts';

type Props = { destination: BackupDestination; folder: string; disabled: boolean; onFolderChange: (folder: string) => void };

export function BackupDestinationFields({ destination, folder, disabled, onFolderChange }: Props) {
    const { t } = useTranslation();
    const folderId = useId();
    return (
        <>
            {destination.isFolderFixed ? (
                <div className="flex flex-col gap-1">
                    <span className="font-medium">{t('backup.folder')}</span>
                    <code data-role="backup-folder">{destination.folder}</code>
                    <p className="text-muted-foreground">{t('backup.folderFixed')}</p>
                </div>
            ) : (
                <div className="flex flex-col gap-2">
                    <Label htmlFor={folderId}>{t('backup.folder')}</Label>
                    <Input id={folderId} value={folder} disabled={disabled} required onChange={event => onFolderChange(event.target.value)} />
                </div>
            )}
            <div className="flex flex-col gap-1">
                <span className="font-medium">{t('backup.branch')}</span>
                <code data-role="backup-branch">{destination.branch}</code>
            </div>
        </>
    );
}
