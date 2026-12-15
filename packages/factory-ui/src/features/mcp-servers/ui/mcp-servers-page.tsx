import { SortableTableHead, TableEmpty, TableSearch, TableSkeleton, TableToolbar } from 'core-ui/DataTable';
import { EmptyState } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { TextLink } from 'core-ui/TextLink';
import { matchesText, useTableState, viewRows } from 'core-ui/table';
import { SearchX, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CompanyTool } from '../../../shared/api/factory.ts';
import { ListPagination } from '../../../shared/ui/list-pagination.tsx';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { ToolRequests } from '../../tool-requests/index.ts';
import { useMcpServers } from '../model/use-mcp-servers.ts';

const COLUMNS = 2;

export function McpServersPage() {
    const { t } = useTranslation();
    const list = useMcpServers();
    return (
        <PageBody>
            <PageHeading title={t('tools.title')} lead={t('tools.lead')} />
            {list.status === 'unavailable' && (
                <Unavailable title={t('tools.unavailable')} reason={list.reason} onRetry={list.retry} data-role="mcp-servers-unavailable" />
            )}
            {list.status === 'listed' && list.servers.length === 0 && <EmptyState size="sm" icon={<Wrench />} title={t('tools.none')} />}
            {(list.status === 'loading' || (list.status === 'listed' && list.servers.length > 0)) && (
                <McpServersTable servers={list.status === 'listed' ? list.servers : undefined} />
            )}
            <ToolRequests />
        </PageBody>
    );
}

/** The validated tools, with their rows still loading when servers is undefined. */
function McpServersTable({ servers }: { servers: CompanyTool[] | undefined }) {
    const { t } = useTranslation();
    const { state, toggleSort, setQuery, setPage } = useTableState<'name'>();
    const view = viewRows(servers ?? [], state, {
        search: (server, query) => matchesText(query, server.title, server.name, server.description),
        sortBy: { name: server => server.title }
    });
    return (
        <>
            <TableToolbar>
                <TableSearch
                    value={state.query}
                    onValueChange={setQuery}
                    aria-label={t('tools.search')}
                    placeholder={t('tools.search')}
                    clearLabel={t('table.clearSearch')}
                />
            </TableToolbar>
            <Table aria-label={t('tools.title')}>
                <TableHeader>
                    <TableRow>
                        <SortableTableHead direction={state.sort?.direction} onSort={() => toggleSort('name')}>
                            {t('tools.name')}
                        </SortableTableHead>
                        <TableHead>{t('tools.description')}</TableHead>
                    </TableRow>
                </TableHeader>
                {servers === undefined ? (
                    <TableSkeleton columns={COLUMNS} label={t('session.loading')} />
                ) : (
                    <TableBody>
                        {view.rows.map(server => (
                            <TableRow key={server.name} data-mcp-server={server.name}>
                                <TableCell>
                                    <TextLink href={`/tools/${encodeURIComponent(server.name)}`}>{server.title}</TextLink>
                                </TableCell>
                                <TableCell>{server.description}</TableCell>
                            </TableRow>
                        ))}
                        {view.total === 0 && <TableEmpty colSpan={COLUMNS} icon={<SearchX />} title={t('tools.noMatch')} data-role="no-match" />}
                    </TableBody>
                )}
            </Table>
            <ListPagination state={{ ...state, page: view.page }} total={view.total} onPageChange={setPage} />
        </>
    );
}
