// In development, /api is proxied to factory-api (prefix kept), as nginx does in the image.
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = { '/api': { target: process.env.FACTORY_API_URL ?? 'http://localhost:8080' } };

export default defineConfig({
    plugins: [react(), tailwindcss()],
    // A single copy of React in the bundle, even when core-ui is linked locally (npm link).
    resolve: { dedupe: ['react', 'react-dom'] },
    // Same origin as the image (http://localhost:8081): a redirect URI registered in the Keycloak "factory-ui" client.
    server: { port: 8081, strictPort: true, proxy: api },
    preview: { port: 8081, strictPort: true, proxy: api }
});
