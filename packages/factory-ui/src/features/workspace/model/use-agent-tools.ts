import { useCallback, useEffect, useState } from 'react';
import { type CompanyTool, listAgentTools } from '../../../shared/api/factory.ts';

export type AgentTools = { status: 'loading' } | { status: 'listed'; tools: CompanyTool[] } | { status: 'unavailable'; reason: string; retry: () => void };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useAgentTools(agent: string): AgentTools {
    const [tools, setTools] = useState<AgentTools>({ status: 'loading' });
    const read = useCallback(() => {
        setTools({ status: 'loading' });
        listAgentTools(agent).then(
            listed => setTools({ status: 'listed', tools: listed }),
            (e: unknown) => setTools({ status: 'unavailable', reason: messageOf(e), retry: read })
        );
    }, [agent]);
    useEffect(read, [read]);
    return tools;
}
