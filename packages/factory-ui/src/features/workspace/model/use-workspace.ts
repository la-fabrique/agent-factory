import { useCallback, useEffect, useState } from 'react';
import { listWorkspaceFiles, readWorkspaceFile } from '../../../shared/api/factory.ts';
import { firstFileOf } from './workspace-files.ts';

type Loaded<T> = { status: 'loading' } | { status: 'unavailable'; reason: string; retry: () => void } | ({ status: 'loaded' } & T);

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

    const shown = file ?? (files.status === 'loaded' ? firstFileOf(agent, files.files) : undefined);

    const readFiles = useCallback(() => {
        setFiles({ status: 'loading' });
        listWorkspaceFiles(agent).then(
            found => setFiles({ status: 'loaded', files: found }),
            (e: unknown) => setFiles({ status: 'unavailable', reason: messageOf(e), retry: readFiles })
        );
    }, [agent]);

    const readFile = useCallback(() => {
        if (shown === undefined) return;
        setOpened({ status: 'loading' });
        readWorkspaceFile(agent, shown).then(
            content => setOpened({ status: 'loaded', content }),
            (e: unknown) => setOpened({ status: 'unavailable', reason: messageOf(e), retry: readFile })
        );
    }, [agent, shown]);

    useEffect(readFiles, [readFiles]);
    useEffect(readFile, [readFile]);

    return { files, shown, opened };
}
