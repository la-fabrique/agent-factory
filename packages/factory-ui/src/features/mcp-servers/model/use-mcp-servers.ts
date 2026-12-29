import { useCallback, useEffect, useState } from 'react';
import { type CompanyTool, listCompanyTools } from '../../../shared/api/factory.ts';
import { messageOf } from '../../../shared/model/message-of.ts';

export type McpServersList =
    | { status: 'loading' }
    | { status: 'listed'; servers: CompanyTool[] }
    | { status: 'unavailable'; reason: string; retry: () => void };

export function useMcpServers(): McpServersList {
    const [list, setList] = useState<McpServersList>({ status: 'loading' });
    const read = useCallback(() => {
        setList({ status: 'loading' });
        listCompanyTools().then(
            servers => setList({ status: 'listed', servers }),
            (e: unknown) => setList({ status: 'unavailable', reason: messageOf(e), retry: read })
        );
    }, []);
    useEffect(read, [read]);
    return list;
}
