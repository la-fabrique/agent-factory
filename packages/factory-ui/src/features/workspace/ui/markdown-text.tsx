import { CodeBlock } from 'core-ui/CodeBlock';
import { type ReactNode, useMemo } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import { fileLinkOf } from '../model/use-workspace.ts';
import { linkedFileOf, splitFrontMatter } from '../model/workspace-files.ts';

// The need puts its groups and each requested tool on their own line, which Markdown would join.
const REMARK_PLUGINS = [remarkBreaks];

// The page and the file already have their titles: those of the text come below them.
const COMPONENTS: Components = {
    h1: ({ children }) => <h3 className="font-heading text-xl font-semibold">{children}</h3>,
    h2: ({ children }) => <h4 className="mt-2 font-heading text-lg font-semibold">{children}</h4>,
    h3: ({ children }) => <h5 className="mt-1 font-semibold">{children}</h5>,
    h4: ({ children }) => <h6 className="font-semibold">{children}</h6>,
    h5: ({ children }) => <h6 className="font-semibold">{children}</h6>,
    ul: ({ children }) => <ul className="list-disc space-y-1 pl-6">{children}</ul>,
    ol: ({ children, start }) => (
        <ol className="list-decimal space-y-1 pl-6" start={start}>
            {children}
        </ol>
    ),
    blockquote: ({ children }) => <blockquote className="border-l-2 border-border pl-4 text-muted-foreground">{children}</blockquote>,
    pre: ({ children }) => <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs/5 [&_code]:bg-transparent [&_code]:p-0">{children}</pre>,
    code: ({ children }) => <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.875em]">{children}</code>
};

type TextLinkProps = { agent: string; path: string; href: string | undefined; children: ReactNode };

function TextLink({ agent, path, href, children }: TextLinkProps) {
    if (!href) return <>{children}</>;
    const file = linkedFileOf(path, href);
    return <a href={file === undefined ? href : fileLinkOf(agent, file)}>{children}</a>;
}

const componentsOf = (agent: string, path: string): Components => ({
    ...COMPONENTS,
    a: ({ href, children }) => (
        <TextLink agent={agent} path={path} href={href}>
            {children}
        </TextLink>
    ),
    // An address written by a model is never loaded without a click.
    img: ({ src, alt }) => (
        <TextLink agent={agent} path={path} href={typeof src === 'string' ? src : undefined}>
            {alt || src}
        </TextLink>
    )
});

export function MarkdownText({ agent, path, content }: { agent: string; path: string; content: string }) {
    const { header, body } = splitFrontMatter(content);
    const components = useMemo(() => componentsOf(agent, path), [agent, path]);
    return (
        <div className="flex max-w-prose min-w-0 flex-col gap-3 break-words">
            {header !== undefined && <CodeBlock code={header} language="yaml" wrap />}
            <Markdown components={components} remarkPlugins={REMARK_PLUGINS}>
                {body}
            </Markdown>
        </div>
    );
}
