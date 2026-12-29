// Signed-in person, shared by the screens once the Keycloak session is established. factory-api has no identity
// endpoint: the name comes from the ID token claims.
import { accessTokenClaims, type User } from 'core-ui/auth';
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isSessionEnded, onSessionEnded, start } from './auth.ts';

export type Me = { username: string; name?: string };

/** What the person's realm roles open: the whole factory, the tool requests alone, or nothing. */
export type Access = 'factory' | 'tool-requests' | 'none';

export type SessionState = { status: 'loading' } | { status: 'signed-in'; me: Me; access: Access } | { status: 'error'; message: string };

// Copy of the rule factory-api enforces, read from the same token: the screens ask it only for what it will answer,
// instead of showing its refusal in every panel.
function accessOf(user: User): Access {
    const realm = accessTokenClaims(user).realm_access;
    const roles: unknown = typeof realm === 'object' && realm !== null ? (realm as { roles?: unknown }).roles : undefined;
    const held = Array.isArray(roles) ? roles : [];
    if (held.includes('agent-editor')) return 'factory';
    return held.includes('resource-admin') ? 'tool-requests' : 'none';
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
                setState({ status: 'signed-in', me: { username: preferred_username ?? sub, name }, access: accessOf(user) });
            } catch (e) {
                setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
            }
        })();
    }, []);
    return state;
}

/** Whether the identity provider refused to renew the session: signed out from another app, or session revoked. */
export const useSessionEnded = (): boolean => useSyncExternalStore(onSessionEnded, isSessionEnded);

export const MeContext = createContext<Me | null>(null);

export function useMe(): Me {
    const me = useContext(MeContext);
    if (!me) throw new Error('useMe outside of MeContext');
    return me;
}
