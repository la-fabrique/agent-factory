import { useCallback, useEffect, useState } from 'react';
import { changeToolRequest, listToolRequests, type ToolRequest, type ToolRequestMove } from '../../../shared/api/factory.ts';

export type ToolRequestsList = { status: 'loading' } | { status: 'listed'; requests: ToolRequest[] } | { status: 'unavailable'; reason: string };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The requested tools, read again after each change: the state shown is always the factory's. */
export function useToolRequests() {
    const [list, setList] = useState<ToolRequestsList>({ status: 'loading' });
    const [refusal, setRefusal] = useState<string>();

    const read = useCallback(async () => {
        try {
            setList({ status: 'listed', requests: await listToolRequests() });
        } catch (e) {
            setList({ status: 'unavailable', reason: messageOf(e) });
        }
    }, []);

    useEffect(() => {
        void read();
    }, [read]);

    const change = useCallback(
        async (name: string, toolChange: { description: string } | { state: ToolRequestMove }) => {
            setRefusal(undefined);
            try {
                await changeToolRequest(name, toolChange);
            } catch (e) {
                setRefusal(messageOf(e));
            }
            await read();
        },
        [read]
    );

    return { list, refusal, change };
}
