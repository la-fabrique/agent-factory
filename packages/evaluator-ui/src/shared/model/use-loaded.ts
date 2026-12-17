import { useCallback, useEffect, useState } from 'react';

export type Loaded<T> = { status: 'loading' } | { status: 'unavailable'; reason: string; retry: () => void } | { status: 'loaded'; value: T };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** What a screen reads from evaluator-api, read again on demand when it could not be. */
export function useLoaded<T>(read: () => Promise<T>): Loaded<T> {
    const [loaded, setLoaded] = useState<Loaded<T>>({ status: 'loading' });
    const load = useCallback(() => {
        setLoaded({ status: 'loading' });
        read().then(
            value => setLoaded({ status: 'loaded', value }),
            (e: unknown) => setLoaded({ status: 'unavailable', reason: messageOf(e), retry: load })
        );
    }, [read]);
    useEffect(load, [load]);
    return loaded;
}
