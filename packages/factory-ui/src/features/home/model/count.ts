type Loaded<T> = { status: 'loading' } | { status: 'unavailable' } | ({ status: 'listed' } & T);

/** How many items a list holds once listed; a list still loading or unreadable stays so. */
export type Count = Loaded<{ count: number }>;

export function countOf<T>(list: Loaded<T>, count: (listed: T) => number): Count {
    return list.status === 'listed' ? { status: 'listed', count: count(list) } : list;
}

/** A count still loading shows an ellipsis; one the factory cannot read says so instead of a misleading zero. */
export function shownCount(count: Count): string {
    if (count.status === 'loading') return '…';
    if (count.status === 'unavailable') return '—';
    return String(count.count);
}
