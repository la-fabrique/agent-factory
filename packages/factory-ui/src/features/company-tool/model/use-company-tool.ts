import { useCallback, useEffect, useState } from 'react';
import { type CompanyTool, openCompanyTool } from '../../../shared/api/factory.ts';

export type OpenedCompanyTool =
    | { status: 'loading' }
    | { status: 'opened'; tool: CompanyTool; agents: string[] }
    | { status: 'unavailable'; reason: string; retry: () => void };

/** The tool named by the address /tools/<name>. */
export const toolNameOf = (location: Pick<Location, 'pathname'>): string => decodeURIComponent(location.pathname.split('/')[2] ?? '');

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useCompanyTool(name: string): OpenedCompanyTool {
    const [opened, setOpened] = useState<OpenedCompanyTool>({ status: 'loading' });
    const read = useCallback(() => {
        setOpened({ status: 'loading' });
        openCompanyTool(name).then(
            ({ tool, agents }) => setOpened({ status: 'opened', tool, agents }),
            (e: unknown) => setOpened({ status: 'unavailable', reason: messageOf(e), retry: read })
        );
    }, [name]);
    useEffect(read, [read]);
    return opened;
}
