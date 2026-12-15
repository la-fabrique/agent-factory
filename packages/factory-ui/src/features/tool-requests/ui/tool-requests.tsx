import { EmptyState, Loading } from 'core-ui/Feedback';
import { Table, TableBody, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { SectionHeading } from 'core-ui/SectionHeading';
import { Inbox } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { useReport } from '../../../shared/ui/use-report.ts';
import { type ToolRequestChange, useToolRequests } from '../model/use-tool-requests.ts';
import { ToolRequestRow } from './tool-request-row.tsx';

/** The tools agents wait for, shown next to the validated ones. */
export function ToolRequests() {
    const { t } = useTranslation();
    const headingId = useId();
    const { list, change } = useToolRequests();
    const report = useReport();
    async function changeTool(name: string, toolChange: ToolRequestChange) {
        report(await change(name, toolChange), { done: t('toolRequests.changed', { name }), refused: t('toolRequests.changeFailed') });
    }
    return (
        <section className="flex flex-col gap-4" aria-labelledby={headingId}>
            <SectionHeading id={headingId} title={t('toolRequests.title')} lead={t('toolRequests.lead')} />
            {list.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {list.status === 'unavailable' && <Unavailable title={t('toolRequests.unavailable')} reason={list.reason} onRetry={list.retry} />}
            {list.status === 'listed' && list.requests.length === 0 && (
                <EmptyState size="sm" icon={<Inbox />} title={t('toolRequests.none')} data-role="no-tool-request" />
            )}
            {list.status === 'listed' && list.requests.length > 0 && (
                <Table aria-label={t('toolRequests.title')}>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{t('toolRequests.name')}</TableHead>
                            <TableHead>{t('toolRequests.description')}</TableHead>
                            <TableHead>{t('toolRequests.state')}</TableHead>
                            <TableHead>{t('toolRequests.neededBy')}</TableHead>
                            <TableHead />
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {list.requests.map(request => (
                            <ToolRequestRow key={request.tool.name} request={request} onChange={toolChange => void changeTool(request.tool.name, toolChange)} />
                        ))}
                    </TableBody>
                </Table>
            )}
        </section>
    );
}
