import { EmptyState, Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { FolderOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { AgentTabs } from '../../agents/index.ts';
import { BackUpAgent } from '../../backups/index.ts';
import { useWorkspace, type WorkspaceFiles, workspaceAddressOf } from '../model/use-workspace.ts';
import { groupsOf } from '../model/workspace-files.ts';
import { AgentTools } from './agent-tools.tsx';
import { FileContent } from './file-content.tsx';
import { FileGroup } from './file-group.tsx';

// Read only: Paul checks what the assistant understood; changing a file goes through the assistant.
export function WorkspacePage() {
    const { t } = useTranslation();
    const { agent, file } = workspaceAddressOf(window.location);
    const { files, shown, opened } = useWorkspace(agent, file);
    return (
        <PageBody>
            <PageHeading title={agent} lead={t('workspace.lead')}>
                <BackUpAgent agent={agent} />
            </PageHeading>
            <AgentTabs agent={agent} current="workspace" />
            <div className="grid items-start gap-4 md:grid-cols-[20rem_minmax(0,1fr)]">
                <div className="flex min-w-0 flex-col gap-4">
                    <AgentFiles agent={agent} files={files} current={shown} />
                    <AgentTools agent={agent} />
                </div>
                {files.status === 'loaded' && files.files.length === 0 && <EmptyState icon={<FolderOpen />} title={t('workspace.none')} />}
                {shown !== undefined && <FileContent agent={agent} path={shown} opened={opened} />}
            </div>
        </PageBody>
    );
}

function AgentFiles({ agent, files, current }: { agent: string; files: WorkspaceFiles; current: string | undefined }) {
    const { t } = useTranslation();
    if (files.status === 'loading') return <Loading>{t('session.loading')}</Loading>;
    if (files.status === 'unavailable') return <Unavailable title={t('workspace.unavailable')} reason={files.reason} onRetry={files.retry} />;
    const { need, published } = groupsOf(agent, files.files);
    return (
        <nav aria-label={t('workspace.files')} className="flex flex-col gap-4">
            <FileGroup name="need" agent={agent} files={need} current={current} />
            <FileGroup name="published" agent={agent} files={published} current={current} />
        </nav>
    );
}
