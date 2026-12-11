import { useEffect, useState } from 'react';
import { type CompanyTool, openCompanyTool } from '../../../shared/api/factory.ts';

export type OpenedCompanyTool = { status: 'loading' } | { status: 'opened'; tool: CompanyTool; agents: string[] } | { status: 'unavailable'; reason: string };

/** The tool named by the address /tools/<name>. */
export const toolNameOf = (location: Pick<Location, 'pathname'>): string => decodeURIComponent(location.pathname.split('/')[2] ?? '');

export function useCompanyTool(name: string): OpenedCompanyTool {
    const [opened, setOpened] = useState<OpenedCompanyTool>({ status: 'loading' });
    useEffect(() => {
        let cancelled = false;
        void openCompanyTool(name).then(
            ({ tool, agents }) => !cancelled && setOpened({ status: 'opened', tool, agents }),
            (e: unknown) => !cancelled && setOpened({ status: 'unavailable', reason: e instanceof Error ? e.message : String(e) })
        );
        return () => {
            cancelled = true;
        };
    }, [name]);
    return opened;
}
