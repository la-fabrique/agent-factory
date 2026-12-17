// In development, /api is proxied to evaluator-api (prefix kept), as nginx does in the image.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const api = { '/api': { target: process.env.EVALUATOR_API_URL ?? 'http://localhost:8090' } };

// The same /config.json as the image's, from the environment of the development server.
const deploymentConfig: Plugin = {
    name: 'deployment-config',
    configureServer(server) {
        server.middlewares.use('/config.json', (_request, response) => {
            response.setHeader('content-type', 'application/json');
            response.end(JSON.stringify({ factoryUrl: process.env.FACTORY_UI_URL ?? '' }));
        });
    }
};

export default defineConfig({
    plugins: [react(), tailwindcss(), deploymentConfig],
    // A single copy of React in the bundle, even when core-ui is linked locally (npm link).
    resolve: { dedupe: ['react', 'react-dom'] },
    // Same origin as the image (http://localhost:8087): a redirect URI registered in the Keycloak "evaluator-ui" client.
    server: { port: 8087, strictPort: true, proxy: api },
    preview: { port: 8087, strictPort: true, proxy: api }
});
