import { spawn } from 'node:child_process';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { PROJECT_ROOT } from './repository.ts';

/** Hands the request to git's own server, a CGI program: the request in its environment, the headers first in its output. */
export function serveGit(request: IncomingMessage, url: URL, response: ServerResponse): void {
    const child = spawn('git', ['http-backend'], {
        stdio: ['pipe', 'pipe', 'inherit'],
        env: {
            PATH: process.env.PATH,
            GIT_PROJECT_ROOT: PROJECT_ROOT,
            GIT_HTTP_EXPORT_ALL: '1',
            REQUEST_METHOD: request.method,
            PATH_INFO: url.pathname,
            QUERY_STRING: url.search.slice(1),
            CONTENT_TYPE: request.headers['content-type'] ?? '',
            HTTP_CONTENT_ENCODING: headerOf(request, 'content-encoding'),
            GIT_PROTOCOL: headerOf(request, 'git-protocol')
        }
    });
    request.pipe(child.stdin);
    const output: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => output.push(chunk));
    child.on('error', error => response.destroy(error));
    child.on('close', () => answer(Buffer.concat(output), response));
}

const headerOf = (request: IncomingMessage, name: string): string => String(request.headers[name] ?? '');

function answer(output: Buffer, response: ServerResponse): void {
    const end = output.indexOf('\r\n\r\n');
    if (end < 0) {
        response.writeHead(500).end();
        return;
    }
    let status = 200;
    for (const line of output.subarray(0, end).toString('latin1').split('\r\n')) {
        const separator = line.indexOf(': ');
        const [name, value] = [line.slice(0, separator), line.slice(separator + 2)];
        if (name === 'Status') status = Number.parseInt(value, 10);
        else response.setHeader(name, value);
    }
    response.writeHead(status).end(output.subarray(end + 4));
}
