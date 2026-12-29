// OIDC sign-in to the "agents" realm with the public "factory-ui" client, through the core-ui mechanism shared by
// every web app.
import { createOidcAuth } from 'core-ui/auth';

const auth = createOidcAuth({
    authority: 'http://keycloak.chat.local:8180/realms/agents',
    clientId: 'factory-ui',
    homePath: '/',
    scope: 'openid profile'
});

export const { start, onSessionEnded, isSessionEnded } = auth;
export const fetchAsPerson = auth.fetch;
export const login = () => auth.signIn();
export const logout = () => auth.signOut();
