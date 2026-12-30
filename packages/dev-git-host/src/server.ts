import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { HOST, makeCertificate } from './certificate.ts';
import { controlBackupRepositories, serveGitHub } from './github.ts';
import { send } from './json.ts';

createSecureServer(makeCertificate('/certificates/git-host.pem'), git).listen(443);
createServer((request, response) => {
    void control(request, response).catch(error => send(response, 500, { error: String(error) }));
}).listen(8080);

function git(request: IncomingMessage, response: ServerResponse): void {
    const url = new URL(request.url ?? '/', `https://${HOST}`);
    if (!url.pathname.startsWith('/api/v3/')) send(response, 404, { message: 'Not Found' });
    else void serveGitHub(request, url, response).catch(error => send(response, 500, { message: String(error) }));
}

async function control(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const route = `${request.method} ${request.url}`;
    if (route === 'GET /health') send(response, 200, { status: 'ok' });
    else if (!(await controlBackupRepositories(request, response))) send(response, 404, { error: `${route}: unknown route` });
}
