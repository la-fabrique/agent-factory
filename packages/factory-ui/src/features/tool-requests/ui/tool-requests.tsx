import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { AlertDescription, AlertTitle } from 'core-ui/primitives/alert';
import { Table, TableBody, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useToolRequests } from '../model/use-tool-requests.ts';
import { ToolRequestRow } from './tool-request-row.tsx';

/** The tools agents wait for, shown next to the validated ones. */
export function ToolRequests() {
    const { t } = useTranslation();
    const { list, refusal, change } = useToolRequests();
    return (
        <section className="space-y-2" aria-label={t('toolRequests.title')}>
            <h2 className="font-semibold text-lg">{t('toolRequests.title')}</h2>
            <p className="text-muted-foreground text-sm">{t('toolRequests.lead')}</p>
            {refusal && (
                <ErrorAlert data-role="tool-request-refusal">
                    <CircleAlert />
                    <AlertTitle>{t('toolRequests.changeFailed')}</AlertTitle>
                    <AlertDescription>{refusal}</AlertDescription>
                </ErrorAlert>
            )}
            {list.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {list.status === 'unavailable' && (
                <ErrorAlert>
                    <CircleAlert />
                    <AlertTitle>{t('toolRequests.unavailable')}</AlertTitle>
                    <AlertDescription>{list.reason}</AlertDescription>
                </ErrorAlert>
            )}
            {list.status === 'listed' && list.requests.length === 0 && (
                <p className="text-muted-foreground" data-role="no-tool-request">
                    {t('toolRequests.none')}
                </p>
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
                            <ToolRequestRow key={request.tool.name} request={request} onChange={toolChange => void change(request.tool.name, toolChange)} />
                        ))}
                    </TableBody>
                </Table>
            )}
        </section>
    );
}
