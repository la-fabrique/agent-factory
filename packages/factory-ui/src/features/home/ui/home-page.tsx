import { PageHeading } from 'core-ui/PageHeading';
import { Button } from 'core-ui/primitives/button';
import { StatTile } from 'core-ui/StatTile';
import { CircleCheck, CircleDashed, MessageSquarePlus, PencilLine, Rocket, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { AgentState } from '../../../shared/api/factory.ts';
import { assistantLinkOf, useSettings } from '../../../shared/model/settings.ts';
import { useAgents } from '../../agents/index.ts';
import { useMcpServers } from '../../mcp-servers/index.ts';

const STATES: { state: AgentState; icon: ReactNode }[] = [
    { state: 'in-progress', icon: <PencilLine /> },
    { state: 'draft', icon: <CircleDashed /> },
    { state: 'ready', icon: <CircleCheck /> },
    { state: 'published', icon: <Rocket /> }
];

/** A count still loading shows an ellipsis; one the factory cannot read says so instead of a misleading zero. */
function countOf(list: { status: 'loading' } | { status: 'unavailable' } | { status: 'listed'; count: number }): string {
    if (list.status === 'loading') return '…';
    if (list.status === 'unavailable') return '—';
    return String(list.count);
}

export function HomePage() {
    const { t } = useTranslation();
    const { list: agents } = useAgents();
    const tools = useMcpServers();
    const { chatUrl } = useSettings();
    const agentsIn = (state: AgentState) =>
        agents.status === 'listed' ? { status: 'listed' as const, count: agents.agents.filter(agent => agent.state === state).length } : agents;
    const toolCount = tools.status === 'listed' ? { status: 'listed' as const, count: tools.servers.length } : tools;
    return (
        <div className="h-full space-y-6 overflow-y-auto p-1">
            <PageHeading title={t('home.title')} lead={t('home.lead')}>
                {chatUrl && (
                    <Button render={<a href={assistantLinkOf(chatUrl)} />} nativeButton={false}>
                        <MessageSquarePlus />
                        {t('home.createWithAssistant')}
                    </Button>
                )}
            </PageHeading>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5" data-testid="dashboard">
                {STATES.map(({ state, icon }) => (
                    <StatTile
                        key={state}
                        render={<a href="/agents" />}
                        label={t(`home.agentsByState.${state}`)}
                        value={countOf(agentsIn(state))}
                        detail={agents.status === 'unavailable' ? t('home.countUnavailable') : undefined}
                        icon={icon}
                        data-agent-count={state}
                    />
                ))}
                <StatTile
                    render={<a href="/mcp-servers" />}
                    label={t('home.toolsCount')}
                    value={countOf(toolCount)}
                    detail={tools.status === 'unavailable' ? t('home.countUnavailable') : undefined}
                    icon={<Wrench />}
                    data-tool-count=""
                />
            </section>
        </div>
    );
}
