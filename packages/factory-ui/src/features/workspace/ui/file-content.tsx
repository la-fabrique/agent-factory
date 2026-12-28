import { CodeBlock } from 'core-ui/CodeBlock';
import { Loading } from 'core-ui/Feedback';
import { Button } from 'core-ui/primitives/button';
import { Surface } from 'core-ui/Surface';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import type { OpenedFile } from '../model/use-workspace.ts';
import { MarkdownText } from './markdown-text.tsx';

// The extension names the language to color, as for any file: AGENTS.md, agent.yaml.
const languageOf = (path: string) => (path.includes('.') ? path.split('.').pop() : undefined);

type FileContentProps = { agent: string; path: string; opened: OpenedFile | undefined };

export function FileContent({ agent, path, opened }: FileContentProps) {
    const { t } = useTranslation();
    if (opened === undefined || opened.status === 'loading') return <Loading>{t('session.loading')}</Loading>;
    if (opened.status === 'unavailable') return <Unavailable title={t('workspace.unavailable')} reason={opened.reason} onRetry={opened.retry} />;
    if (languageOf(path) === 'md') return <MarkdownFile agent={agent} path={path} content={opened.content} />;
    return <SourceFile path={path} content={opened.content} />;
}

// The formatted text hides part of the file (link targets, comments) that the published agent reads.
function MarkdownFile({ agent, path, content }: { agent: string; path: string; content: string }) {
    const { t } = useTranslation();
    const [isSource, setIsSource] = useState(false);
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <Button variant="outline" size="sm" className="self-end" onClick={() => setIsSource(!isSource)}>
                {t(isSource ? 'workspace.showFormatted' : 'workspace.showSource')}
            </Button>
            {isSource ? (
                <SourceFile path={path} content={content} />
            ) : (
                <Surface className="min-w-0" data-role="file-content">
                    <p className="break-all font-mono text-muted-foreground text-xs">{path}</p>
                    <MarkdownText agent={agent} path={path} content={content} />
                </Surface>
            )}
        </div>
    );
}

function SourceFile({ path, content }: { path: string; content: string }) {
    const { t } = useTranslation();
    return (
        <CodeBlock
            className="min-w-0"
            code={content}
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
