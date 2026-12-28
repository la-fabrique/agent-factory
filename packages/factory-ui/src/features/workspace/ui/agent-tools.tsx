import { Loading } from 'core-ui/Feedback';
import { Surface } from 'core-ui/Surface';
import { TextLink } from 'core-ui/TextLink';
import { Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { useAgentTools } from '../model/use-agent-tools.ts';

// The company tools the agent uses, by their name: their access stays with the IT.
export function AgentTools({ agent }: { agent: string }) {
    const { t } = useTranslation();
    const tools = useAgentTools(agent);
    return (
        <Surface className="gap-3 p-4" title={t('workspace.tools')} lead={t('workspace.toolsLead')} data-section="agent-tools">
            {tools.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {tools.status === 'unavailable' && <Unavailable title={t('workspace.unavailable')} reason={tools.reason} onRetry={tools.retry} />}
            {tools.status === 'listed' && tools.tools.length === 0 && <p className="text-muted-foreground text-sm">{t('workspace.noTool')}</p>}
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
        </Surface>
    );
}
