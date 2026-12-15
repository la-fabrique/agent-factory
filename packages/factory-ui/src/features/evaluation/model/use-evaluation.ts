import { useCallback, useEffect, useState } from 'react';
import { type Evaluation, readEvaluation } from '../../../shared/api/factory.ts';

export type LoadedEvaluation =
    | { status: 'loading' }
    | { status: 'unavailable'; reason: string; retry: () => void }
    | { status: 'loaded'; evaluation: Evaluation };

/** The agent is read from the address, /agents/<name>/evaluation: Paul can share the link. */
export const evaluatedAgentOf = (location: Location): string => decodeURIComponent(location.pathname.replace(/^\/agents\/([^/]+)\/evaluation$/, '$1'));

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useEvaluation(agent: string): LoadedEvaluation {
    const [loaded, setLoaded] = useState<LoadedEvaluation>({ status: 'loading' });
    const read = useCallback(() => {
        setLoaded({ status: 'loading' });
        readEvaluation(agent).then(
            evaluation => setLoaded({ status: 'loaded', evaluation }),
            (e: unknown) => setLoaded({ status: 'unavailable', reason: messageOf(e), retry: read })
        );
    }, [agent]);
    useEffect(read, [read]);
    return loaded;
}
