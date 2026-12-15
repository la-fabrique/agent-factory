import { ConfirmDialog } from 'core-ui/ConfirmDialog';
import { useTranslation } from 'react-i18next';
import type { Agent } from '../../../shared/api/factory.ts';

type Props = { agent: Agent | undefined; pending: boolean; onConfirm: (name: string) => void; onCancel: () => void };

// A deletion cannot be undone: Paul confirms knowing what disappears, the chat entry included for a published agent.
export function DeleteAgentDialog({ agent, pending, onConfirm, onCancel }: Props) {
    const { t } = useTranslation();
    return (
        <ConfirmDialog
            open={agent !== undefined}
            tone="destructive"
            title={agent && t('agents.deletion.title', { name: agent.name })}
            description={agent && t(agent.state === 'published' ? 'agents.deletion.whatGoesPublished' : 'agents.deletion.whatGoes')}
            confirmLabel={t('agents.deletion.confirm')}
            cancelLabel={t('agents.deletion.cancel')}
            pending={pending}
            onConfirm={() => agent && onConfirm(agent.name)}
            onCancel={onCancel}
        />
    );
}
