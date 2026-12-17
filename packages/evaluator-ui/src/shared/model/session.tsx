// Signed-in person, shared by the screens once the Keycloak session is established. The name comes from the ID token
// claims.
import { accessTokenClaims, type User } from 'core-ui/auth';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { start } from './auth.ts';

export type Me = { username: string; name?: string };

export type SessionState = { status: 'loading' } | { status: 'signed-in'; me: Me; creator: boolean } | { status: 'error'; message: string };

// Copy of the rule evaluator-api enforces, read from the same token: only agent creators read the evaluations.
function isCreator(user: User): boolean {
    const realm = accessTokenClaims(user).realm_access;
    const roles: unknown = typeof realm === 'object' && realm !== null ? (realm as { roles?: unknown }).roles : undefined;
    return Array.isArray(roles) && roles.includes('agent-editor');
}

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
                setState({ status: 'signed-in', me: { username: preferred_username ?? sub, name }, creator: isCreator(user) });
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
