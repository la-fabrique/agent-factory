import { useEffect, useState } from 'react';
import { listWorkspaceFiles, readWorkspaceFile } from '../../../shared/api/factory.ts';

type Loaded<T> = { status: 'loading' } | { status: 'unavailable'; reason: string } | ({ status: 'loaded' } & T);

export type WorkspaceFiles = Loaded<{ files: string[] }>;
export type OpenedFile = Loaded<{ content: string }>;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The agent and the file are read from the address: each file Paul opens is a link he can share. */
export function workspaceAddressOf(location: Location): { agent: string; file?: string } {
    const agent = decodeURIComponent(location.pathname.replace(/^\/agents\//, ''));
    return { agent, file: new URLSearchParams(location.search).get('file') ?? undefined };
}

export const fileLinkOf = (agent: string, file: string) => `/agents/${encodeURIComponent(agent)}?${new URLSearchParams({ file })}`;

export function useWorkspace(agent: string, file: string | undefined) {
    const [files, setFiles] = useState<WorkspaceFiles>({ status: 'loading' });
    const [opened, setOpened] = useState<OpenedFile>();

    useEffect(() => {
        listWorkspaceFiles(agent).then(
            found => setFiles({ status: 'loaded', files: found }),
            e => setFiles({ status: 'unavailable', reason: messageOf(e) })
        );
    }, [agent]);

    useEffect(() => {
        if (file === undefined) return;
        setOpened({ status: 'loading' });
        readWorkspaceFile(agent, file).then(
            content => setOpened({ status: 'loaded', content }),
            e => setOpened({ status: 'unavailable', reason: messageOf(e) })
        );
    }, [agent, file]);

    return { files, opened };
}
