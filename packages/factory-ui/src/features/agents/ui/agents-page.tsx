import { EmptyState } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Button } from 'core-ui/primitives/button';
import { Bot, MessageSquarePlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Agent } from '../../../shared/api/factory.ts';
import { assistantLinkOf, useSettings } from '../../../shared/model/settings.ts';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { useReport } from '../../../shared/ui/use-report.ts';
import { LoadAgent } from '../../backups/index.ts';
import { type Refusal, useAgents } from '../model/use-agents.ts';
import { AgentsTable } from './agents-table.tsx';
import { DeleteAgentDialog } from './delete-agent-dialog.tsx';

export function AgentsPage() {
    const { t } = useTranslation();
    const { list, declareReady, remove, reload } = useAgents();
    const deletion = useDeletion(remove);
    const report = useReport();
    return (
        <PageBody>
            <PageHeading title={t('agents.title')} lead={t('agents.lead')}>
                <LoadAgent onLoaded={reload} />
            </PageHeading>
            {list.status === 'unavailable' && <Unavailable title={t('agents.unavailable')} reason={list.reason} onRetry={list.retry} />}
            {list.status === 'listed' && list.agents.length === 0 && <NoAgent />}
            {(list.status === 'loading' || (list.status === 'listed' && list.agents.length > 0)) && (
                <AgentsTable
                    agents={list.status === 'listed' ? list.agents : undefined}
                    onDeclareReady={async name =>
                        report(await declareReady(name), {
                            done: t('agents.declaredReady', { name }),
                            refused: t('agents.declareReadyFailed')
                        })
                    }
                    onDelete={deletion.ask}
                />
            )}
            <DeleteAgentDialog
                agent={deletion.agent}
                pending={deletion.pending}
                onCancel={deletion.cancel}
                onConfirm={async name =>
                    report(await deletion.confirm(name), { done: t('agents.deletion.done', { name }), refused: t('agents.deletion.failed') })
                }
            />
        </PageBody>
    );
}

// No agent at all is a first visit, not an empty search: the way to make one is the assistant.
function NoAgent() {
    const { t } = useTranslation();
    const { chatUrl } = useSettings();
    return (
        <EmptyState
            icon={<Bot />}
            title={t('agents.none')}
            description={t('agents.noneLead')}
            action={
                chatUrl && (
                    <Button render={<a href={assistantLinkOf(chatUrl)} />} nativeButton={false}>
                        <MessageSquarePlus />
                        {t('describeNewAgent')}
                    </Button>
                )
            }
        />
    );
}

/** The agent Paul is about to delete: the dialog stays open, its buttons disabled, until the factory answers. */
function useDeletion(remove: (name: string) => Promise<Refusal>) {
    const [agent, setAgent] = useState<Agent>();
    const [pending, setPending] = useState(false);
    async function confirm(name: string): Promise<Refusal> {
        setPending(true);
        const refusal = await remove(name);
        setPending(false);
        setAgent(undefined);
        return refusal;
    }
    return { agent, pending, ask: setAgent, cancel: () => setAgent(undefined), confirm };
}
