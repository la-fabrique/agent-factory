// In development, /api is proxied to factory-api (prefix kept), as nginx does in the image.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { themeScriptPlugin } from 'core-ui/vite';
import { type Connect, defineConfig, type Plugin } from 'vite';

const api = { '/api': { target: process.env.FACTORY_API_URL ?? 'http://localhost:8080' } };

// The same /config.json as the image's, from the environment of the development server; without it, the identity
// server of the development stack.
const serveDeploymentConfig: Connect.NextHandleFunction = (_request, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(
        JSON.stringify({
            oidcAuthority: process.env.OIDC_AUTHORITY ?? 'http://keycloak.chat.local:8180/realms/agents',
            oidcClientId: process.env.OIDC_CLIENT_ID ?? 'factory-ui',
            evaluatorUrl: process.env.EVALUATOR_UI_URL ?? ''
        })
    );
};
const deploymentConfig: Plugin = {
    name: 'deployment-config',
    configureServer: server => void server.middlewares.use('/config.json', serveDeploymentConfig),
    configurePreviewServer: server => void server.middlewares.use('/config.json', serveDeploymentConfig)
};

export default defineConfig({
    plugins: [react(), tailwindcss(), themeScriptPlugin(), deploymentConfig],
    // A single copy of React in the bundle, even when core-ui is linked locally (npm link).
    resolve: { dedupe: ['react', 'react-dom'] },
    // Same origin as the image (http://localhost:8081): a redirect URI registered in the Keycloak "factory-ui" client.
    server: { port: 8081, strictPort: true, proxy: api },
    preview: { port: 8081, strictPort: true, proxy: api }
});
