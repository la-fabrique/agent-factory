import { useCallback, useEffect, useState } from 'react';
import { type Agent, declareAgentReady, listAgents } from '../../../shared/api/factory.ts';

export type AgentsList = { status: 'loading' } | { status: 'listed'; agents: Agent[] } | { status: 'unavailable'; reason: string };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The agents and their state, read again once Paul declares one ready: the state shown is always the factory's. */
export function useAgents() {
    const [list, setList] = useState<AgentsList>({ status: 'loading' });
    const [refusal, setRefusal] = useState<string>();

    const read = useCallback(async () => {
        try {
            setList({ status: 'listed', agents: await listAgents() });
        } catch (e) {
            setList({ status: 'unavailable', reason: messageOf(e) });
        }
    }, []);

    useEffect(() => {
        void read();
    }, [read]);

    const declareReady = useCallback(
        async (name: string) => {
            setRefusal(undefined);
            try {
                await declareAgentReady(name);
            } catch (e) {
                setRefusal(messageOf(e));
            }
            await read();
        },
        [read]
    );

    return { list, refusal, declareReady };
}
