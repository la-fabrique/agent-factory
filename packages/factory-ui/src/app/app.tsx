// Sign-in (Keycloak redirect) first: nothing is asked of factory-api before the session is established.
import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { Button } from 'core-ui/primitives/button';
import { useTranslation } from 'react-i18next';
import { login } from '../shared/model/auth.ts';
import { MeContext, useSession } from '../shared/model/session.tsx';
import { Layout } from './layout.tsx';
import { pageAt } from './pages.ts';

export function App() {
    const { t } = useTranslation();
    const session = useSession();
    // Each page is its own address, loaded in full: the factory has too few screens to need a router.
    const page = pageAt(window.location.pathname);
    if (session.status === 'loading') return <Loading>{t('session.signingIn')}</Loading>;
    if (session.status === 'error')
        return (
            <div className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-6">
                <ErrorAlert>{t('session.unavailable', { reason: session.message })}</ErrorAlert>
                <Button variant="outline" type="button" onClick={() => void login()}>
                    {t('session.signInAgain')}
                </Button>
            </div>
        );
    return (
        <MeContext.Provider value={session.me}>
            <Layout page={page}>
                <page.Component />
            </Layout>
        </MeContext.Provider>
    );
}
