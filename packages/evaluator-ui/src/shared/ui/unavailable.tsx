import { ErrorAlert } from 'core-ui/Feedback';
import { Button } from 'core-ui/primitives/button';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

type UnavailableProps = Omit<ComponentProps<typeof ErrorAlert>, 'title' | 'description' | 'action'> & {
    title: string;
    reason: string;
    onRetry: () => void;
};

/** What the evaluator could not read, and why; Paul reads it again without reloading the page. */
export function Unavailable({ title, reason, onRetry, ...props }: UnavailableProps) {
    const { t } = useTranslation();
    return (
        <ErrorAlert
            title={title}
            description={reason}
            action={
                <Button variant="outline" size="sm" type="button" onClick={onRetry}>
                    {t('feedback.retry')}
                </Button>
            }
            {...props}
        />
    );
}
