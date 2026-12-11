import { Loading } from 'core-ui/Feedback';
import { Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAgentTools } from '../model/use-agent-tools.ts';

// The company tools the agent uses, by their name: their access stays with the IT.
export function AgentTools({ agent }: { agent: string }) {
    const { t } = useTranslation();
    const tools = useAgentTools(agent);
    return (
        <section aria-labelledby="agent-tools" className="space-y-2" data-section="agent-tools">
            <h2 id="agent-tools" className="font-heading text-lg font-semibold">
                {t('workspace.tools')}
            </h2>
            {tools.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {tools.status === 'unavailable' && <p className="text-muted-foreground">{tools.reason}</p>}
            {tools.status === 'listed' && tools.tools.length === 0 && <p className="text-muted-foreground">{t('workspace.noTool')}</p>}
            {tools.status === 'listed' && (
                <ul className="space-y-1">
                    {tools.tools.map(tool => (
                        <li key={tool.name} data-tool={tool.name}>
                            <a className="flex items-center gap-2 underline-offset-4 hover:underline" href={`/tools/${encodeURIComponent(tool.name)}`}>
                                <Wrench className="size-4 shrink-0" />
                                {tool.title}
                            </a>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
