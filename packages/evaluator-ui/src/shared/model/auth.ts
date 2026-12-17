// OIDC sign-in to the "agents" realm with the public "evaluator-ui" client, through the core-ui mechanism shared by
// every web app.
import { createOidcAuth } from 'core-ui/auth';

const auth = createOidcAuth({
    authority: 'http://keycloak.chat.local:8180/realms/agents',
    clientId: 'evaluator-ui',
    homePath: '/',
    scope: 'openid profile'
});

export const { start, currentUser } = auth;
export const login = () => auth.signIn();
export const logout = () => auth.signOut();
