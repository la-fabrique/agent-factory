import { Button } from 'core-ui/primitives/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from 'core-ui/primitives/dialog';
import { useTranslation } from 'react-i18next';
import type { Agent } from '../../../shared/api/factory.ts';

// A deletion cannot be undone: Paul confirms knowing what disappears, the chat entry included for a published agent.
export function DeleteAgentDialog({ agent, onConfirm, onCancel }: { agent: Agent | undefined; onConfirm: (name: string) => void; onCancel: () => void }) {
    const { t } = useTranslation();
    return (
        <Dialog open={agent !== undefined} onOpenChange={open => !open && onCancel()}>
            {agent && (
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t('agents.deletion.title', { name: agent.name })}</DialogTitle>
                        <DialogDescription>
                            {t(agent.state === 'published' ? 'agents.deletion.whatGoesPublished' : 'agents.deletion.whatGoes')}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter closeLabel={t('agents.deletion.cancel')}>
                        <Button variant="destructive" type="button" onClick={() => onConfirm(agent.name)}>
                            {t('agents.deletion.confirm')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            )}
        </Dialog>
    );
}
