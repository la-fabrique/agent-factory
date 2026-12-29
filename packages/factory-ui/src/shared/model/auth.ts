// OIDC sign-in with the identity server and the public client the deployment names, through the core-ui mechanism
// shared by every web app: one build of the web app serves any company.
import { createOidcAuth } from 'core-ui/auth';
import { readDeploymentConfig } from '../api/deployment.ts';

const config = await readDeploymentConfig();
const auth = createOidcAuth({
    authority: config.oidcAuthority,
    clientId: config.oidcClientId,
    homePath: '/',
    scope: 'openid profile'
});

export const { start, onSessionEnded } = auth;
export const fetchAsPerson = auth.fetch;
export const login = () => auth.signIn();
export const logout = () => auth.signOut();
