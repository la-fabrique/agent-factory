import { useEffect, useState } from 'react';
import { type Evaluation, readEvaluation } from '../../../shared/api/factory.ts';

export type LoadedEvaluation = { status: 'loading' } | { status: 'unavailable'; reason: string } | { status: 'loaded'; evaluation: Evaluation };

/** The agent is read from the address, /agents/<name>/evaluation: Paul can share the link. */
export const evaluatedAgentOf = (location: Location): string => decodeURIComponent(location.pathname.replace(/^\/agents\/([^/]+)\/evaluation$/, '$1'));

export function useEvaluation(agent: string): LoadedEvaluation {
    const [loaded, setLoaded] = useState<LoadedEvaluation>({ status: 'loading' });
    useEffect(() => {
        readEvaluation(agent).then(
            evaluation => setLoaded({ status: 'loaded', evaluation }),
            e => setLoaded({ status: 'unavailable', reason: e instanceof Error ? e.message : String(e) })
        );
    }, [agent]);
    return loaded;
}
