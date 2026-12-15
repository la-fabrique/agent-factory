import { useCallback, useEffect, useState } from 'react';
import { changeToolRequest, listToolRequests, type ToolRequest, type ToolRequestMove } from '../../../shared/api/factory.ts';

export type ToolRequestsList =
    | { status: 'loading' }
    | { status: 'listed'; requests: ToolRequest[] }
    | { status: 'unavailable'; reason: string; retry: () => void };

export type ToolRequestChange = { description: string } | { state: ToolRequestMove };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The requested tools, read again after each change: the state shown is always the factory's. */
export function useToolRequests() {
    const [list, setList] = useState<ToolRequestsList>({ status: 'loading' });

    const read = useCallback(async () => {
        try {
            setList({ status: 'listed', requests: await listToolRequests() });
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

    /** Resolves to why the factory refused the change, or undefined once it is made. */
    const change = useCallback(
        async (name: string, toolChange: ToolRequestChange): Promise<string | undefined> => {
            let refusal: string | undefined;
            try {
                await changeToolRequest(name, toolChange);
            } catch (e) {
                refusal = messageOf(e);
            }
            await read();
            return refusal;
        },
        [read]
    );

    return { list, change };
}
