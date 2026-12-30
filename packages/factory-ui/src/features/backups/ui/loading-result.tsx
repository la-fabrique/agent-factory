import { TextLink } from 'core-ui/TextLink';
import { useTranslation } from 'react-i18next';
import type { LoadedAgent } from '../../../shared/api/backups.ts';

export function LoadingResult({ loaded: { name, leftOut } }: { loaded: LoadedAgent }) {
    const { t } = useTranslation();
    return (
        <div role="status" className="flex flex-col gap-2" data-loaded={name}>
            <p>{t('loading.done', { name })}</p>
            {leftOut.length > 0 && (
                <div>
                    <p>{t('loading.leftOut')}</p>
                    <ul className="list-disc pl-6">
                        {leftOut.map(path => (
                            <li key={path} data-left-out={path}>
                                <code>{path}</code>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <p>
                <TextLink href={`/agents/${encodeURIComponent(name)}`} data-role="loaded-agent">
                    {t('loading.open')}
                </TextLink>
            </p>
        </div>
    );
}
