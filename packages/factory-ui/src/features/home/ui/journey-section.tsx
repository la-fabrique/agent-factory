import { StatTile } from 'core-ui/StatTile';
import { Surface } from 'core-ui/Surface';
import { ChevronRight, CircleCheck, CircleDashed, PencilLine, Rocket } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AGENT_STATES, type AgentState } from '../../../shared/api/factory.ts';
import { useAgents } from '../../agents/index.ts';
import { countOf, shownCount } from '../model/count.ts';

const ICONS: Record<AgentState, ReactNode> = {
    'in-progress': <PencilLine />,
    draft: <CircleDashed />,
    ready: <CircleCheck />,
    published: <Rocket />
};

// The states follow each other: an arrow between two tiles shows the way to the chat.
export function JourneySection() {
    const { t } = useTranslation();
    const { list } = useAgents();
    return (
        <Surface aria-labelledby="journey-title" data-section="journey">
            <div>
                <h2 id="journey-title" className="font-heading text-lg font-semibold">
                    {t('home.journey.title')}
                </h2>
                <p className="text-sm text-muted-foreground">{t('home.journey.lead')}</p>
            </div>
            <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
                {AGENT_STATES.map((state, index) => (
                    <Fragment key={state}>
                        {index > 0 && (
                            <li aria-hidden className="flex items-center justify-center text-muted-foreground">
                                <ChevronRight className="rotate-90 lg:rotate-0" />
                            </li>
                        )}
                        <li className="flex-1">
                            <StatTile
                                className="h-full"
                                render={<a href={`/agents?state=${state}`} aria-label={t('home.journey.openState', { state: t(`agents.states.${state}`) })} />}
                                label={t(`agents.states.${state}`)}
                                value={shownCount(countOf(list, ({ agents }) => agents.filter(agent => agent.state === state).length))}
                                detail={list.status === 'unavailable' ? t('home.countUnavailable') : t(`home.journey.explains.${state}`)}
                                icon={ICONS[state]}
                                data-agent-count={state}
                            />
                        </li>
                    </Fragment>
                ))}
            </ol>
        </Surface>
    );
}
