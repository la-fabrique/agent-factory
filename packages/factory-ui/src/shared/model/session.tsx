// Signed-in person, shared by the screens once the Keycloak session is established. factory-api has no identity
// endpoint: the name comes from the ID token claims.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { start } from './auth.ts';

export type Me = { username: string; name?: string };

export type SessionState = { status: 'loading' } | { status: 'signed-in'; me: Me } | { status: 'error'; message: string };

export function useSession(): SessionState {
    const [state, setState] = useState<SessionState>({ status: 'loading' });
    const started = useRef(false);
    useEffect(() => {
        // StrictMode mounts twice: the authorization code can be exchanged only once.
        if (started.current) return;
        started.current = true;
        void (async () => {
            try {
                // Without a user, the page leaves to sign in: the screen stays loading.
                const user = await start();
                if (!user) return;
                const { preferred_username, name, sub } = user.profile;
                setState({ status: 'signed-in', me: { username: preferred_username ?? sub, name } });
            } catch (e) {
                setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
            }
        })();
    }, []);
    return state;
}

export const MeContext = createContext<Me | null>(null);

export function useMe(): Me {
    const me = useContext(MeContext);
    if (!me) throw new Error('useMe outside of MeContext');
    return me;
}
