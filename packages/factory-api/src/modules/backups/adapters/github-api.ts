import type { OpenedRepository } from '../application/ports.ts';
import { RepositoryFailure } from '../domain/repository-failure.ts';

const PUBLIC_HOST = 'github.com';

/** The REST API of one repository. No error tells more than the status: an answer may repeat what was sent. */
export class GitHubApi {
    readonly owner: string;
    private readonly url: string;
    private readonly headers: Record<string, string>;
    private readonly timeoutMs: number;

    constructor({ address, access }: OpenedRepository, timeoutMs: number) {
        const { host, origin, pathname } = new URL(address);
        const isPublic = host === PUBLIC_HOST;
        this.owner = pathname.split('/')[1] ?? '';
        this.url = `${isPublic ? 'https://api.github.com' : `${origin}/api/v3`}/repos${pathname}`;
        this.timeoutMs = timeoutMs;
        this.headers = {
            authorization: `Bearer ${access}`,
            accept: 'application/vnd.github+json',
            'user-agent': 'agent-factory',
            // A company's own server is behind the public one, and refuses a version it does not know.
            'x-github-api-version': isPublic ? '2026-03-10' : '2022-11-28'
        };
    }

    async get<T>(path: string): Promise<T> {
        return this.accepted<T>(await this.call('GET', path));
    }

    /** Undefined when the repository, already read, has no such thing. */
    async find<T>(path: string): Promise<T | undefined> {
        const response = await this.call('GET', path);
        return response.status === 404 ? undefined : this.accepted<T>(response);
    }

    async send<T>(method: 'POST' | 'PATCH', path: string, body: object): Promise<T> {
        return this.accepted<T>(await this.call(method, path, body));
    }

    private async call(method: string, path: string, body?: object): Promise<Response> {
        const sent = body === undefined ? {} : { body: JSON.stringify(body) };
        // Following a redirection would turn a write into a read, and could take the access elsewhere.
        const request: RequestInit = { method, headers: this.headers, redirect: 'manual', signal: AbortSignal.timeout(this.timeoutMs), ...sent };
        return fetch(`${this.url}${path}`, request).catch(() => {
            throw new RepositoryFailure('le dépôt ne répond pas : réessayez plus tard');
        });
    }

    private async accepted<T>(response: Response): Promise<T> {
        if (!response.ok) throw new RepositoryFailure(reasonOf(response));
        try {
            return (await response.json()) as T;
        } catch {
            throw new RepositoryFailure("la réponse du dépôt n'a pas pu être lue : réessayez plus tard");
        }
    }
}

function reasonOf({ status, headers }: Response): string {
    if (status === 429 || (status === 403 && (headers.has('retry-after') || headers.get('x-ratelimit-remaining') === '0')))
        return 'le dépôt a reçu trop de demandes : réessayez plus tard';
    if (status === 401 || status === 403) return "le dépôt refuse l'accès saisi par l'administrateur de la plateforme : demandez-lui de le vérifier";
    // GitHub answers as if the repository did not exist to an access that may not read it, or not write to it.
    if (status === 404) return "le dépôt est introuvable, ou l'accès saisi par l'administrateur de la plateforme ne permet pas d'y lire ou d'y écrire";
    if (status >= 300 && status < 400) return "le dépôt a changé d'adresse : demandez à un administrateur de la plateforme de la corriger";
    if (status === 409 || status === 422)
        return "le dépôt n'a pas accepté la demande : il est vide, protégé ou vient de changer ; réessayez, puis demandez à un administrateur de la plateforme";
    return `le dépôt est indisponible (HTTP ${status}) : réessayez plus tard`;
}
