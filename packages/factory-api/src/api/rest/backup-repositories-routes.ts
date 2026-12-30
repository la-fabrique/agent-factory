import type { ConfigureBackupRepositories } from '../../modules/backups/index.ts';
import type { Json } from '../../shared/json.ts';
import { rolesOf } from '../../shared/keycloak-access-token.ts';
import { pathOf, type RequestHandler, readJson, sendJson } from '../http/index.ts';

const REPOSITORIES = /^\/api\/backup-repositories(?:\/([^/]+))?$/;
const CONFIGURES = 'platform-admin';
const READS = ['agent-editor', CONFIGURES];

type Response = Parameters<RequestHandler>[1];

// Every agent creator reads the repositories, to choose one; only a platform administrator changes them.
export function createBackupRepositoriesHandler(repositories: ConfigureBackupRepositories): RequestHandler {
    return async (request, response) => {
        const match = REPOSITORIES.exec(pathOf(request));
        if (match === null) return false;
        const name = match[1];
        const allowed = name === undefined ? ['GET'] : ['PUT', 'DELETE'];
        if (!allowed.includes(request.method ?? '')) {
            response.writeHead(405, { allow: allowed.join(', ') }).end();
            return true;
        }
        const held = rolesOf(request.headers.authorization);
        if (!(name === undefined ? READS : [CONFIGURES]).some(role => held.includes(role))) {
            sendJson(response, 403, { error: 'seul un administrateur de la plateforme configure les dépôts des sauvegardes' });
            return true;
        }
        try {
            if (name === undefined) sendJson(response, 200, { repositories: await repositories.list() });
            else if (request.method === 'PUT') await configure(repositories, name, (await readJson(request)) as Json | undefined, response);
            else await withdraw(repositories, name, response);
        } catch (error) {
            console.error(`factory-api : dépôts des sauvegardes : ${error instanceof Error ? error.message : error}`);
            sendJson(response, 503, { error: 'les dépôts des sauvegardes sont indisponibles pour le moment' });
        }
        return true;
    };
}

async function configure(repositories: ConfigureBackupRepositories, name: string, declared: Json | undefined, response: Response): Promise<void> {
    const outcome = await repositories.configure(name, declared);
    if (outcome.ok) sendJson(response, 200, { repository: outcome.repository });
    else sendJson(response, 400, { error: outcome.reason });
}

async function withdraw(repositories: ConfigureBackupRepositories, name: string, response: Response): Promise<void> {
    if (await repositories.withdraw(name)) response.writeHead(204).end();
    else sendJson(response, 404, { error: `aucun dépôt « ${name} »` });
}
