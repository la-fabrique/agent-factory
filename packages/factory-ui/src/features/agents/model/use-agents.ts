import { useCallback, useEffect, useState } from 'react';
import { type Agent, type AgentState, declareAgentReady, deleteAgent, listAgents } from '../../../shared/api/factory.ts';

/** What Paul asked that the factory did not do, and why. */
export type Refusal = { action: 'declareReady' | 'delete'; reason: string };

export type AgentsList = { status: 'loading' } | { status: 'listed'; agents: Agent[] } | { status: 'unavailable'; reason: string };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The agents (all, or those in one state), read again once Paul declares one ready or deletes one: the list shown is always the factory's. */
export function useAgents(state?: AgentState) {
    const [list, setList] = useState<AgentsList>({ status: 'loading' });
    const [refusal, setRefusal] = useState<Refusal>();

    const read = useCallback(async () => {
        try {
            setList({ status: 'listed', agents: await listAgents(state) });
        } catch (e) {
            setList({ status: 'unavailable', reason: messageOf(e) });
        }
    }, [state]);

    useEffect(() => {
        void read();
    }, [read]);

    const act = useCallback(
        async (action: Refusal['action'], request: () => Promise<void>) => {
            setRefusal(undefined);
            try {
                await request();
            } catch (e) {
                setRefusal({ action, reason: messageOf(e) });
            }
            await read();
        },
        [read]
    );

    const declareReady = useCallback((name: string) => act('declareReady', () => declareAgentReady(name)), [act]);
    const remove = useCallback((name: string) => act('delete', () => deleteAgent(name)), [act]);

    return { list, refusal, declareReady, remove };
}
