import { Button } from 'core-ui/primitives/button';
import { Input } from 'core-ui/primitives/input';
import { Label } from 'core-ui/primitives/label';
import { Surface } from 'core-ui/Surface';
import { type FormEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BackupRepository } from '../../../shared/api/backups.ts';

const NOTHING: BackupRepository = { name: '', address: '' };

/** onConfigure resolves to whether the factory kept the repository; what was typed stays when it did not. */
export function ConfigureRepositoryForm({ onConfigure }: { onConfigure: (repository: BackupRepository) => Promise<boolean> }) {
    const { t } = useTranslation();
    const nameId = useId();
    const addressId = useId();
    const [typed, setTyped] = useState(NOTHING);
    const [isPending, setIsPending] = useState(false);
    async function submit(event: FormEvent) {
        event.preventDefault();
        setIsPending(true);
        if (await onConfigure({ name: typed.name.trim(), address: typed.address.trim() })) setTyped(NOTHING);
        setIsPending(false);
    }
    return (
        <Surface className="gap-3 p-4" title={t('backupRepositories.configure')} lead={t('backupRepositories.accessInVault')}>
            <form className="flex max-w-xl flex-col gap-4" onSubmit={event => void submit(event)}>
                <div className="flex flex-col gap-2">
                    <Label htmlFor={nameId}>{t('backupRepositories.name')}</Label>
                    <Input
                        id={nameId}
                        value={typed.name}
                        required
                        placeholder="hr-agents"
                        onChange={event => setTyped({ ...typed, name: event.target.value })}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <Label htmlFor={addressId}>{t('backupRepositories.address')}</Label>
                    <Input
                        id={addressId}
                        type="url"
                        value={typed.address}
                        required
                        placeholder="https://github.com/company/hr-agents"
                        onChange={event => setTyped({ ...typed, address: event.target.value })}
                    />
                </div>
                <div>
                    <Button type="submit" disabled={isPending}>
                        {t('backupRepositories.save')}
                    </Button>
                </div>
            </form>
        </Surface>
    );
}
