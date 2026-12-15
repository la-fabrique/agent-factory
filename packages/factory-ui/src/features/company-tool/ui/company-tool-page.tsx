import { EmptyState, Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { SectionHeading } from 'core-ui/SectionHeading';
import { TextLink } from 'core-ui/TextLink';
import { Bot } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { workspaceLinkOf } from '../../agents/index.ts';
import { toolNameOf, useCompanyTool } from '../model/use-company-tool.ts';

// What the tool does and which agents use it: never its access, which only the IT handles.
export function CompanyToolPage() {
    const { t } = useTranslation();
    const headingId = useId();
    const name = toolNameOf(window.location);
    const opened = useCompanyTool(name);
    if (opened.status === 'loading') return <Loading>{t('session.loading')}</Loading>;
    if (opened.status === 'unavailable') return <Unavailable title={t('tool.unavailable')} reason={opened.reason} onRetry={opened.retry} />;
    return (
        <PageBody data-company-tool={opened.tool.name}>
            <PageHeading title={opened.tool.title} lead={opened.tool.description} />
            <section aria-labelledby={headingId} className="flex flex-col gap-2">
                <SectionHeading id={headingId} title={t('tool.agents')} />
                {opened.agents.length === 0 && <EmptyState size="sm" icon={<Bot />} title={t('tool.noAgent')} />}
                <ul className="space-y-1">
                    {opened.agents.map(agent => (
                        <li key={agent} data-agent={agent} className="flex items-center gap-2">
                            <Bot aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                            <TextLink href={workspaceLinkOf(agent)}>{agent}</TextLink>
                        </li>
                    ))}
                </ul>
            </section>
        </PageBody>
    );
}
