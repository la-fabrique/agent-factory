import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { PageHeading } from 'core-ui/PageHeading';
import { AlertDescription, AlertTitle } from 'core-ui/primitives/alert';
import { CircleAlert, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fileLinkOf, type OpenedFile, useWorkspace, workspaceAddressOf } from '../model/use-workspace.ts';
import { AgentTools } from './agent-tools.tsx';

// Read only: Paul checks what the assistant understood; changing a file goes through the assistant.
export function WorkspacePage() {
    const { t } = useTranslation();
    const { agent, file } = workspaceAddressOf(window.location);
    const { files, opened } = useWorkspace(agent, file);
    return (
        <div className="h-full space-y-4 overflow-y-auto p-1">
            <PageHeading title={`${t('workspace.title')} · ${agent}`} lead={t('workspace.lead', { name: agent })} />
            <AgentTools agent={agent} />
            {files.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {files.status === 'unavailable' && <Unavailable reason={files.reason} />}
            {files.status === 'loaded' && (
                <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
                    <nav aria-label={t('workspace.files')}>
                        {files.files.length === 0 && <p className="text-muted-foreground">{t('workspace.none')}</p>}
                        <ul className="space-y-1">
                            {files.files.map(path => (
                                <li key={path} data-file={path}>
                                    <a
                                        className={`flex items-center gap-2 rounded px-2 py-1 hover:bg-muted ${path === file ? 'bg-muted font-medium' : ''}`}
                                        href={fileLinkOf(agent, path)}
                                        aria-current={path === file ? 'page' : undefined}
                                    >
                                        <FileText className="size-4 shrink-0" />
                                        {path}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    {file === undefined ? <p className="text-muted-foreground">{t('workspace.choose')}</p> : <FileContent path={file} opened={opened} />}
                </div>
            )}
        </div>
    );
}

function FileContent({ path, opened }: { path: string; opened: OpenedFile | undefined }) {
    const { t } = useTranslation();
    if (opened === undefined || opened.status === 'loading') return <Loading>{t('session.loading')}</Loading>;
    if (opened.status === 'unavailable') return <Unavailable reason={opened.reason} />;
    return (
        <section aria-label={path} className="min-w-0 rounded border">
            <h2 className="border-b px-3 py-2 font-medium">{path}</h2>
            <pre className="overflow-x-auto whitespace-pre-wrap p-3 text-sm" data-role="file-content">
                {opened.content}
            </pre>
        </section>
    );
}

function Unavailable({ reason }: { reason: string }) {
    const { t } = useTranslation();
    return (
        <ErrorAlert>
            <CircleAlert />
            <AlertTitle>{t('workspace.unavailable')}</AlertTitle>
            <AlertDescription>{reason}</AlertDescription>
        </ErrorAlert>
    );
}
