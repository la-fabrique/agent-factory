import { Notice } from 'core-ui/Feedback';
import { Button } from 'core-ui/primitives/button';
import { useTranslation } from 'react-i18next';
import { login } from '../shared/model/auth.ts';
import { useSessionEnded } from '../shared/model/session.tsx';

// The page leaves only on a click: a redirect on its own would lose what the person was writing.
export function SessionEndedNotice() {
    const { t } = useTranslation();
    const ended = useSessionEnded();
    if (!ended) return null;
    return (
        // In view wherever the person had scrolled to.
        <div className="sticky top-0 z-10 rounded-lg bg-background">
            <Notice
                tone="warning"
                role="status"
                title={t('session.ended')}
                description={t('session.endedLead')}
                action={
                    <Button size="sm" type="button" onClick={() => void login()}>
                        {t('session.signInAgain')}
                    </Button>
                }
            />
        </div>
    );
}
