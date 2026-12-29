import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { makeCertificate } from './certificate.ts';
import { serveGit } from './http-backend.ts';
import { REPOSITORY_PATH, type RepositoryContent, removeRepository, writeRepository } from './repository.ts';

type State = 'missing' | 'readable' | 'private' | 'silent';

// One repository at a time: test scenarios must run one after another.
let state: State = 'missing';
let requestCount = 0;

createServer(git).listen(80);
createSecureServer(makeCertificate('/certificates/git-host.pem'), git).listen(443);
createServer((request, response) => {
    void control(request, response).catch(error => send(response, 500, { error: String(error) }));
}).listen(8080);

function git(request: IncomingMessage, response: ServerResponse): void {
    requestCount += 1;
    const url = new URL(request.url ?? '/', 'https://git.dev.internal');
    if (!url.pathname.startsWith(`${REPOSITORY_PATH}/`) || state === 'missing') send(response, 404, { error: 'not found' });
    else if (state === 'readable') serveGit(request, url, response);
    else if (state === 'private') {
        response.setHeader('www-authenticate', 'Basic realm="git"');
        send(response, 401, { error: 'authentication required' });
    }
    // Silent: the connection stays open, without an answer.
}

async function control(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const route = `${request.method} ${request.url}`;
    if (route === 'GET /health') send(response, 200, { status: 'ok' });
    else if (route === 'GET /requests') send(response, 200, { count: requestCount });
    else if (route === 'PUT /repository') {
        await setRepository((await readJson(request)) as RepositoryContent | { state: 'private' | 'silent' });
        send(response, 200, { state });
    } else if (route === 'DELETE /repository') {
        await removeRepository();
        state = 'missing';
        requestCount = 0;
        send(response, 200, { state });
    } else send(response, 404, { error: `${route}: unknown route` });
}

async function setRepository(wanted: RepositoryContent | { state: 'private' | 'silent' }): Promise<void> {
    if ('state' in wanted) {
        state = wanted.state;
        return;
    }
    await writeRepository(wanted);
    state = 'readable';
}

async function readJson(request: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    for await (const chunk of request as AsyncIterable<Buffer>) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function send(response: ServerResponse, status: number, body: unknown): void {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body));
}
