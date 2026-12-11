import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { PageHeading } from 'core-ui/PageHeading';
import { AlertDescription, AlertTitle } from 'core-ui/primitives/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CompanyTool } from '../../../shared/api/factory.ts';
import { ToolRequests } from '../../tool-requests/index.ts';
import { useMcpServers } from '../model/use-mcp-servers.ts';

export function McpServersPage() {
    const { t } = useTranslation();
    const list = useMcpServers();
    return (
        <div className="h-full space-y-4 overflow-y-auto p-1">
            <PageHeading title={t('tools.title')} lead={t('tools.lead')} />
            {list.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {list.status === 'unavailable' && (
                <ErrorAlert data-role="mcp-servers-unavailable">
                    <CircleAlert />
                    <AlertTitle>{t('tools.unavailable')}</AlertTitle>
                    <AlertDescription>{list.reason}</AlertDescription>
                </ErrorAlert>
            )}
            {list.status === 'listed' && <McpServersTable servers={list.servers} />}
            <ToolRequests />
        </div>
    );
}

function McpServersTable({ servers }: { servers: CompanyTool[] }) {
    const { t } = useTranslation();
    if (servers.length === 0) return <p className="text-muted-foreground">{t('tools.none')}</p>;
    return (
        <Table aria-label={t('tools.title')}>
            <TableHeader>
                <TableRow>
                    <TableHead>{t('tools.name')}</TableHead>
                    <TableHead>{t('tools.description')}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {servers.map(server => (
                    <TableRow key={server.name} data-mcp-server={server.name}>
                        <TableCell className="font-medium">
                            <a className="underline-offset-4 hover:underline" href={`/tools/${encodeURIComponent(server.name)}`}>
                                {server.title}
                            </a>
                        </TableCell>
                        <TableCell>{server.description}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
