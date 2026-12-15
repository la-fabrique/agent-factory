import { EmptyState, Loading } from 'core-ui/Feedback';
import { SectionHeading } from 'core-ui/SectionHeading';
import { TextLink } from 'core-ui/TextLink';
import { Wrench } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { useAgentTools } from '../model/use-agent-tools.ts';

// The company tools the agent uses, by their name: their access stays with the IT.
export function AgentTools({ agent }: { agent: string }) {
    const { t } = useTranslation();
    const headingId = useId();
    const tools = useAgentTools(agent);
    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-2" data-section="agent-tools">
            <SectionHeading id={headingId} title={t('workspace.tools')} />
            {tools.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {tools.status === 'unavailable' && <Unavailable title={t('workspace.unavailable')} reason={tools.reason} onRetry={tools.retry} />}
            {tools.status === 'listed' && tools.tools.length === 0 && <EmptyState size="sm" icon={<Wrench />} title={t('workspace.noTool')} />}
            {tools.status === 'listed' && tools.tools.length > 0 && (
                <ul className="space-y-1">
                    {tools.tools.map(tool => (
                        <li key={tool.name} className="flex items-center gap-2">
                            <Wrench aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                            <TextLink href={`/tools/${encodeURIComponent(tool.name)}`} data-tool={tool.name}>
                                {tool.title}
                            </TextLink>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
