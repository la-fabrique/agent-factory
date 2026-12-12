import { TablePagination } from 'core-ui/DataTable';
import type { TableState } from 'core-ui/table';
import { useTranslation } from 'react-i18next';

type ListPaginationProps = { state: TableState; total: number; onPageChange: (page: number) => void };

/** Page navigation of a registry list, hidden while every row fits on one page. */
export function ListPagination({ state, total, onPageChange }: ListPaginationProps) {
    const { t } = useTranslation();
    if (total <= state.pageSize) return null;
    return (
        <TablePagination
            page={state.page}
            pageSize={state.pageSize}
            total={total}
            onPageChange={onPageChange}
            summary={range => t('table.summary', range)}
            labels={{ previous: t('table.previous'), next: t('table.next') }}
        />
    );
}
