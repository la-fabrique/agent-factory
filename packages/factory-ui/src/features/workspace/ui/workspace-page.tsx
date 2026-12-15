import { CodeBlock } from 'core-ui/CodeBlock';
import { EmptyState, Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { FileText, FolderOpen, MousePointerClick } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { AgentTabs } from '../../agents/index.ts';
import { fileLinkOf, type OpenedFile, useWorkspace, workspaceAddressOf } from '../model/use-workspace.ts';
import { AgentTools } from './agent-tools.tsx';

// Read only: Paul checks what the assistant understood; changing a file goes through the assistant.
export function WorkspacePage() {
    const { t } = useTranslation();
    const { agent, file } = workspaceAddressOf(window.location);
    const { files, opened } = useWorkspace(agent, file);
    return (
        <PageBody>
            <PageHeading title={`${t('workspace.title')} · ${agent}`} lead={t('workspace.lead', { name: agent })} />
            <AgentTabs agent={agent} current="workspace" />
            <AgentTools agent={agent} />
            {files.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {files.status === 'unavailable' && <Unavailable title={t('workspace.unavailable')} reason={files.reason} onRetry={files.retry} />}
            {files.status === 'loaded' && files.files.length === 0 && <EmptyState icon={<FolderOpen />} title={t('workspace.none')} />}
            {files.status === 'loaded' && files.files.length > 0 && (
                <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
                    <FileList agent={agent} files={files.files} current={file} />
                    {file === undefined ? (
                        <EmptyState size="sm" icon={<MousePointerClick />} title={t('workspace.choose')} />
                    ) : (
                        <FileContent path={file} opened={opened} />
                    )}
                </div>
            )}
        </PageBody>
    );
}

function FileList({ agent, files, current }: { agent: string; files: string[]; current: string | undefined }) {
    const { t } = useTranslation();
    return (
        <nav aria-label={t('workspace.files')}>
            <ul className="space-y-1">
                {files.map(path => (
                    <li key={path} data-file={path}>
                        <a
                            className={`flex items-center gap-2 rounded px-2 py-1 hover:bg-muted ${path === current ? 'bg-muted font-medium' : ''}`}
                            href={fileLinkOf(agent, path)}
                            aria-current={path === current ? 'page' : undefined}
                        >
                            <FileText className="size-4 shrink-0" />
                            {path}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

// The extension names the language to color, as for any file: AGENTS.md, agent.yaml.
const languageOf = (path: string) => (path.includes('.') ? path.split('.').pop() : undefined);

function FileContent({ path, opened }: { path: string; opened: OpenedFile | undefined }) {
    const { t } = useTranslation();
    if (opened === undefined || opened.status === 'loading') return <Loading>{t('session.loading')}</Loading>;
    if (opened.status === 'unavailable') return <Unavailable title={t('workspace.unavailable')} reason={opened.reason} onRetry={opened.retry} />;
    return (
        <CodeBlock
            className="min-w-0"
            code={opened.content}
            title={path}
            language={languageOf(path)}
            showLineNumbers
            wrap
            copyLabel={t('feedback.copy')}
            copiedLabel={t('feedback.copied')}
            data-role="file-content"
        />
    );
}
