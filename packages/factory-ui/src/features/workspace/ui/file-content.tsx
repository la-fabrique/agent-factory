import { CodeBlock } from 'core-ui/CodeBlock';
import { Loading } from 'core-ui/Feedback';
import { Surface } from 'core-ui/Surface';
import { useTranslation } from 'react-i18next';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import type { OpenedFile } from '../model/use-workspace.ts';
import { MarkdownText } from './markdown-text.tsx';

// The extension names the language to color, as for any file: AGENTS.md, agent.yaml.
const languageOf = (path: string) => (path.includes('.') ? path.split('.').pop() : undefined);

export function FileContent({ path, opened }: { path: string; opened: OpenedFile | undefined }) {
    const { t } = useTranslation();
    if (opened === undefined || opened.status === 'loading') return <Loading>{t('session.loading')}</Loading>;
    if (opened.status === 'unavailable') return <Unavailable title={t('workspace.unavailable')} reason={opened.reason} onRetry={opened.retry} />;
    const language = languageOf(path);
    if (language === 'md')
        return (
            <Surface className="min-w-0" data-role="file-content">
                <p className="break-all font-mono text-muted-foreground text-xs">{path}</p>
                <MarkdownText content={opened.content} />
            </Surface>
        );
    return (
        <CodeBlock
            className="min-w-0"
            code={opened.content}
            title={path}
            language={language}
            showLineNumbers
            wrap
            copyLabel={t('feedback.copy')}
            copiedLabel={t('feedback.copied')}
            data-role="file-content"
        />
    );
}
