import { useCallback, useEffect, useState } from 'react';
import { type Agent, declareAgentReady, deleteAgent, listAgents } from '../../../shared/api/factory.ts';

export type AgentsList = { status: 'loading' } | { status: 'listed'; agents: Agent[] } | { status: 'unavailable'; reason: string; retry: () => void };

/** Why the factory did not do what Paul asked; undefined once it is done. */
export type Refusal = string | undefined;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The agents, read again once Paul declares one ready or deletes one: the list shown is always the factory's. */
export function useAgents() {
    const [list, setList] = useState<AgentsList>({ status: 'loading' });

    const read = useCallback(async () => {
        try {
            setList({ status: 'listed', agents: await listAgents() });
        } catch (e) {
            setList({
                status: 'unavailable',
                reason: messageOf(e),
                retry: () => {
                    setList({ status: 'loading' });
                    void read();
                }
            });
        }
    }, []);

    useEffect(() => {
        void read();
    }, [read]);

    const act = useCallback(
        async (request: () => Promise<void>): Promise<Refusal> => {
            let refusal: Refusal;
            try {
                await request();
            } catch (e) {
                refusal = messageOf(e);
            }
            await read();
            return refusal;
        },
        [read]
    );

    const declareReady = useCallback((name: string) => act(() => declareAgentReady(name)), [act]);
    const remove = useCallback((name: string) => act(() => deleteAgent(name)), [act]);

    return { list, declareReady, remove };
}
