import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { Button } from 'core-ui/primitives/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'core-ui/primitives/dialog';
import { Label } from 'core-ui/primitives/label';
import { NativeSelect, NativeSelectOption } from 'core-ui/primitives/native-select';
import { type FormEvent, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useBackup } from '../model/use-backup.ts';
import { BackupDestinationFields } from './backup-destination-fields.tsx';
import { BackupResult } from './backup-result.tsx';

type Props = { agent: string; repositories: string[]; proposed: string; onClose: () => void };

/** Paul confirms where the backup goes, then opens its pull request or reads why nothing was copied. */
export function BackupDialog({ agent, repositories, proposed, onClose }: Props) {
    const { t } = useTranslation();
    const formId = useId();
    const repositoryId = useId();
    const { repository, chooseRepository, folder, changeFolder, step, confirm } = useBackup(agent, proposed);
    const isCopying = step.status === 'copying';
    const isDone = step.status === 'done';
    function submit(event: FormEvent) {
        event.preventDefault();
        if (step.status === 'to-confirm') void confirm(step.destination);
    }
    return (
        // Closing while the agent is copied would hide its result, without stopping the copy.
        <Dialog open onOpenChange={open => !open && !isCopying && onClose()}>
            <DialogContent data-role="backup">
                <DialogHeader>
                    <DialogTitle>{t('backup.title', { name: agent })}</DialogTitle>
                    <DialogDescription>{t('backup.lead')}</DialogDescription>
                </DialogHeader>
                {isDone ? (
                    <BackupResult done={step.done} />
                ) : (
                    <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={repositoryId}>{t('backup.repository')}</Label>
                            <NativeSelect id={repositoryId} value={repository} disabled={isCopying} onChange={event => chooseRepository(event.target.value)}>
                                {repositories.map(name => (
                                    <NativeSelectOption key={name} value={name}>
                                        {name}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </div>
                        {step.status === 'reading' && <Loading>{t('backup.reading')}</Loading>}
                        {step.status === 'impossible' && <ErrorAlert title={t('backup.refused')} description={step.reason} />}
                        {(step.status === 'to-confirm' || step.status === 'copying') && (
                            <BackupDestinationFields destination={step.destination} folder={folder} disabled={isCopying} onFolderChange={changeFolder} />
                        )}
                        {step.status === 'to-confirm' && step.refusal !== undefined && <ErrorAlert title={t('backup.refused')} description={step.refusal} />}
                    </form>
                )}
                <DialogFooter>
                    <Button variant="outline" type="button" disabled={isCopying} onClick={onClose}>
                        {t(isDone ? 'feedback.close' : 'backup.cancel')}
                    </Button>
                    {!isDone && (
                        <Button type="submit" form={formId} disabled={step.status !== 'to-confirm' || folder.trim() === ''}>
                            {t(isCopying ? 'backup.copying' : 'backup.confirm')}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
