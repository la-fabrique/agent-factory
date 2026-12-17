import { ToneBadge } from 'core-ui/ToneBadge';
import { useTranslation } from 'react-i18next';

/** Whether an example passes, and why it fails. */
export function ResultBadge({ passed, reason }: { passed: boolean; reason?: string }) {
    const { t } = useTranslation();
    return (
        <div className="space-y-1">
            <ToneBadge tone={passed ? 'ok' : 'danger'} data-role="example-result">
                {t(passed ? 'result.passes' : 'result.fails')}
            </ToneBadge>
            {reason && (
                <p className="text-muted-foreground text-sm" data-role="example-reason">
                    {reason}
                </p>
            )}
        </div>
    );
}
