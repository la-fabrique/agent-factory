import { useEffect, useState } from 'react';
import { type CompanyTool, listAgentTools } from '../../../shared/api/factory.ts';

export type AgentTools = { status: 'loading' } | { status: 'listed'; tools: CompanyTool[] } | { status: 'unavailable'; reason: string };

export function useAgentTools(agent: string): AgentTools {
    const [tools, setTools] = useState<AgentTools>({ status: 'loading' });
    useEffect(() => {
        let cancelled = false;
        void listAgentTools(agent).then(
            listed => !cancelled && setTools({ status: 'listed', tools: listed }),
            (e: unknown) => !cancelled && setTools({ status: 'unavailable', reason: e instanceof Error ? e.message : String(e) })
        );
        return () => {
            cancelled = true;
        };
    }, [agent]);
    return tools;
}
