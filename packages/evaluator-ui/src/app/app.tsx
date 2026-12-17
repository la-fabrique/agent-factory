// Sign-in (Keycloak redirect) first: nothing is asked of evaluator-api before the session is established.
import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { Button } from 'core-ui/primitives/button';
import { Toaster } from 'core-ui/Toaster';
import { useTranslation } from 'react-i18next';
import { login } from '../shared/model/auth.ts';
import { MeContext, useSession } from '../shared/model/session.tsx';
import { Layout } from './layout.tsx';
import { pageAt } from './pages.ts';
import { ReservedPage } from './reserved-page.tsx';

export function App() {
    const { t } = useTranslation();
    const session = useSession();
    if (session.status === 'loading') return <Loading>{t('session.signingIn')}</Loading>;
    if (session.status === 'error')
        return (
            <div className="mx-auto max-w-3xl px-4 py-6">
                <ErrorAlert
                    title={t('session.unavailable')}
                    description={session.message}
                    action={
                        <Button variant="outline" size="sm" type="button" onClick={() => void login()}>
                            {t('session.signInAgain')}
                        </Button>
                    }
                />
            </div>
        );
    // Each page is its own address, loaded in full: the evaluator has too few screens to need a router.
    const page = pageAt(window.location.pathname);
    return (
        <MeContext.Provider value={session.me}>
            <Toaster label={t('feedback.notifications')} closeLabel={t('feedback.close')}>
                <Layout page={page}>{session.creator ? <page.Component /> : <ReservedPage />}</Layout>
            </Toaster>
        </MeContext.Provider>
    );
}
