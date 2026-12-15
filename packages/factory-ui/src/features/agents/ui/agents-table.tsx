import { SortableTableHead, TableEmpty, TableFilter, TableSearch, TableSkeleton, TableToolbar } from 'core-ui/DataTable';
import { Table, TableBody, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { includesChoice, matchesText, type SortDirection, type TableState, useTableState, viewRows } from 'core-ui/table';
import { SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AGENT_STATES, type Agent, type AgentState } from '../../../shared/api/factory.ts';
import { ListPagination } from '../../../shared/ui/list-pagination.tsx';
import { type AgentActions, AgentRow } from './agent-row.tsx';

type SortKey = 'name' | 'state';
type Filters = { state: AgentState[] };
type AgentsTableState = TableState<SortKey, Filters>;

const COLUMNS = 3;

// The home page links each agent state to this page, ?state=draft: the filter lives in the address, to be shared.
function statesInAddress(): AgentState[] | undefined {
    const chosen = new URLSearchParams(window.location.search).getAll('state');
    const states = AGENT_STATES.filter(state => chosen.includes(state));
    return states.length > 0 ? states : undefined;
}

function keepStatesInAddress(states: AgentState[] | undefined) {
    const query = new URLSearchParams((states ?? []).map(state => ['state', state]));
    window.history.replaceState(null, '', query.size > 0 ? `?${query}` : window.location.pathname);
}

/** The agents table, with its rows still loading when agents is undefined. */
export function AgentsTable({ agents, ...actions }: { agents: Agent[] | undefined } & AgentActions) {
    const { t } = useTranslation();
    const table = useTableState<SortKey, Filters>({
        defaultValue: { filters: { state: statesInAddress() } },
        onValueChange: next => keepStatesInAddress(next.filters.state)
    });
    const { state } = table;
    const view = viewRows(agents ?? [], state, {
        search: (agent, query) => matchesText(query, agent.name),
        filter: (agent, filters) => includesChoice(filters.state, agent.state),
        // By lifecycle order rather than by label, which changes with the language.
        sortBy: { name: agent => agent.name, state: agent => AGENT_STATES.indexOf(agent.state) }
    });
    return (
        <>
            <TableToolbar>
                <TableSearch
                    value={state.query}
                    onValueChange={table.setQuery}
                    aria-label={t('agents.search')}
                    placeholder={t('agents.search')}
                    clearLabel={t('table.clearSearch')}
                />
                <TableFilter
                    label={t('agents.state')}
                    options={AGENT_STATES.map(value => ({ value, label: t(`agents.states.${value}`) }))}
                    value={state.filters.state}
                    onValueChange={states => table.setFilter('state', states)}
                    clearLabel={t('agents.showAll')}
                />
            </TableToolbar>
            <Table aria-label={t('agents.title')}>
                <AgentsHeader state={state} onSort={table.toggleSort} />
                {agents === undefined ? (
                    <TableSkeleton columns={COLUMNS} label={t('session.loading')} />
                ) : (
                    <TableBody>
                        {view.rows.map(agent => (
                            <AgentRow key={agent.name} agent={agent} {...actions} />
                        ))}
                        {view.total === 0 && <TableEmpty colSpan={COLUMNS} icon={<SearchX />} title={t('agents.noMatch')} data-role="no-match" />}
                    </TableBody>
                )}
            </Table>
            <ListPagination state={{ ...state, page: view.page }} total={view.total} onPageChange={table.setPage} />
        </>
    );
}

function AgentsHeader({ state, onSort }: { state: AgentsTableState; onSort: (key: SortKey) => void }) {
    const { t } = useTranslation();
    const directionOf = (key: SortKey): SortDirection | undefined => (state.sort?.key === key ? state.sort.direction : undefined);
    return (
        <TableHeader>
            <TableRow>
                <SortableTableHead direction={directionOf('name')} onSort={() => onSort('name')}>
                    {t('agents.name')}
                </SortableTableHead>
                <SortableTableHead direction={directionOf('state')} onSort={() => onSort('state')}>
                    {t('agents.state')}
                </SortableTableHead>
                <TableHead />
            </TableRow>
        </TableHeader>
    );
}
