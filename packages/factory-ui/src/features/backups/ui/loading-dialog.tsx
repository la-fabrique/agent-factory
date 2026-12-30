import { ErrorAlert } from 'core-ui/Feedback';
import { Button } from 'core-ui/primitives/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'core-ui/primitives/dialog';
import { Input } from 'core-ui/primitives/input';
import { Label } from 'core-ui/primitives/label';
import { NativeSelect, NativeSelectOption } from 'core-ui/primitives/native-select';
import { type FormEvent, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useLoading } from '../model/use-loading.ts';
import { LoadingResult } from './loading-result.tsx';

/** onLoaded: the page behind shows the agents, and must show the new one. */
type Props = { repositories: string[]; proposed: string; onLoaded?: () => void; onClose: () => void };

/** Paul says where the agent is, then opens it in the factory or reads why nothing was kept. */
export function LoadingDialog({ repositories, proposed, onLoaded, onClose }: Props) {
    const { t } = useTranslation();
    const formId = useId();
    const repositoryId = useId();
    const folderId = useId();
    const branchId = useId();
    const { repository, chooseRepository, folder, changeFolder, branch, changeBranch, step, load } = useLoading(proposed, onLoaded);
    const isCopying = step.status === 'copying';
    const isDone = step.status === 'done';
    function submit(event: FormEvent) {
        event.preventDefault();
        if (step.status === 'to-fill') void load();
    }
    return (
        // Closing while the agent is copied would hide its result, without stopping the copy.
        <Dialog open onOpenChange={open => !open && !isCopying && onClose()}>
            <DialogContent data-role="loading">
                <DialogHeader>
                    <DialogTitle>{t('loading.title')}</DialogTitle>
                    <DialogDescription>{t('loading.lead')}</DialogDescription>
                </DialogHeader>
                {isDone ? (
                    <LoadingResult loaded={step.loaded} />
                ) : (
                    <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={repositoryId}>{t('loading.repository')}</Label>
                            <NativeSelect id={repositoryId} value={repository} disabled={isCopying} onChange={event => chooseRepository(event.target.value)}>
                                {repositories.map(name => (
                                    <NativeSelectOption key={name} value={name}>
                                        {name}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={folderId}>{t('loading.folder')}</Label>
                            <Input
                                id={folderId}
                                value={folder}
                                disabled={isCopying}
                                required
                                placeholder="agents/support-rh"
                                aria-describedby={`${folderId}-hint`}
                                onChange={event => changeFolder(event.target.value)}
                            />
                            <p id={`${folderId}-hint`} className="text-muted-foreground">
                                {t('loading.folderHint')}
                            </p>
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label htmlFor={branchId}>{t('loading.branch')}</Label>
                            <Input
                                id={branchId}
                                value={branch}
                                disabled={isCopying}
                                aria-describedby={`${branchId}-hint`}
                                onChange={event => changeBranch(event.target.value)}
                            />
                            <p id={`${branchId}-hint`} className="text-muted-foreground">
                                {t('loading.branchHint')}
                            </p>
                        </div>
                        {step.status === 'to-fill' && step.refusal !== undefined && <ErrorAlert title={t('loading.refused')} description={step.refusal} />}
                    </form>
                )}
                <DialogFooter>
                    <Button variant="outline" type="button" disabled={isCopying} onClick={onClose}>
                        {t(isDone ? 'feedback.close' : 'loading.cancel')}
                    </Button>
                    {!isDone && (
                        <Button type="submit" form={formId} disabled={isCopying || folder.trim() === ''}>
                            {t(isCopying ? 'loading.copying' : 'loading.confirm')}
                        </Button>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
