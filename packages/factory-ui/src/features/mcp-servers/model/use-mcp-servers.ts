import { useEffect, useState } from 'react';
import { type CompanyTool, listCompanyTools } from '../../../shared/api/factory.ts';

export type McpServersList = { status: 'loading' } | { status: 'listed'; servers: CompanyTool[] } | { status: 'unavailable'; reason: string };

export function useMcpServers(): McpServersList {
    const [list, setList] = useState<McpServersList>({ status: 'loading' });
    useEffect(() => {
        let cancelled = false;
        void listCompanyTools().then(
            servers => !cancelled && setList({ status: 'listed', servers }),
            (e: unknown) => !cancelled && setList({ status: 'unavailable', reason: e instanceof Error ? e.message : String(e) })
        );
        return () => {
            cancelled = true;
        };
    }, []);
    return list;
}
