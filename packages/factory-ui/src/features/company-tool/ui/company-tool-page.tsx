import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { PageHeading } from 'core-ui/PageHeading';
import { AlertDescription, AlertTitle } from 'core-ui/primitives/alert';
import { Bot, CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toolNameOf, useCompanyTool } from '../model/use-company-tool.ts';

// What the tool does and which agents use it: never its access, which only the IT handles.
export function CompanyToolPage() {
    const { t } = useTranslation();
    const name = toolNameOf(window.location);
    const opened = useCompanyTool(name);
    if (opened.status === 'loading') return <Loading>{t('session.loading')}</Loading>;
    if (opened.status === 'unavailable')
        return (
            <ErrorAlert>
                <CircleAlert />
                <AlertTitle>{t('tool.unavailable')}</AlertTitle>
                <AlertDescription>{opened.reason}</AlertDescription>
            </ErrorAlert>
        );
    return (
        <div className="h-full space-y-4 overflow-y-auto p-1" data-company-tool={opened.tool.name}>
            <PageHeading title={opened.tool.title} lead={opened.tool.description} />
            <section aria-labelledby="tool-agents" className="space-y-2">
                <h2 id="tool-agents" className="font-heading text-lg font-semibold">
                    {t('tool.agents')}
                </h2>
                {opened.agents.length === 0 && <p className="text-muted-foreground">{t('tool.noAgent')}</p>}
                <ul className="space-y-1">
                    {opened.agents.map(agent => (
                        <li key={agent} data-agent={agent}>
                            <a className="flex items-center gap-2 underline-offset-4 hover:underline" href={`/agents/${encodeURIComponent(agent)}`}>
                                <Bot className="size-4 shrink-0" />
                                {agent}
                            </a>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
