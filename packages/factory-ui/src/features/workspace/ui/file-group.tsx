import { Surface } from 'core-ui/Surface';
import { ClipboardList, FileText, GraduationCap, type LucideIcon, Settings2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { fileLinkOf } from '../model/use-workspace.ts';
import type { WorkspaceFile } from '../model/workspace-files.ts';

const ICONS: Record<WorkspaceFile['kind'], LucideIcon> = { need: ClipboardList, skill: GraduationCap, definition: Settings2, other: FileText };

type FileGroupProps = { name: 'need' | 'published'; agent: string; files: WorkspaceFile[]; current: string | undefined };

export function FileGroup({ name, agent, files, current }: FileGroupProps) {
    const { t } = useTranslation();
    return (
        <Surface className="gap-3 p-4" title={t(`workspace.groups.${name}.title`)} lead={t(`workspace.groups.${name}.lead`)} data-section={`${name}-files`}>
            {files.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t('workspace.notWritten')}</p>
            ) : (
                <ul className="space-y-1">
                    {files.map(file => (
                        <FileLink key={file.path} agent={agent} file={file} isCurrent={file.path === current} />
                    ))}
                </ul>
            )}
        </Surface>
    );
}

function FileLink({ agent, file, isCurrent }: { agent: string; file: WorkspaceFile; isCurrent: boolean }) {
    const { t } = useTranslation();
    const Icon = ICONS[file.kind];
    return (
        <li data-file={file.path}>
            <a
                className={`flex items-center gap-2 rounded px-2 py-1 hover:bg-muted ${isCurrent ? 'bg-muted font-medium' : ''}`}
                href={fileLinkOf(agent, file.path)}
                aria-current={isCurrent ? 'page' : undefined}
            >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span className="min-w-0 break-words">{labelOf(file, t)}</span>
            </a>
        </li>
    );
}

function labelOf(file: WorkspaceFile, t: ReturnType<typeof useTranslation>['t']): string {
    if (file.kind === 'other') return file.path;
    return file.kind === 'skill' ? t('workspace.skill', { name: file.skill }) : t(`workspace.${file.kind}`);
}
