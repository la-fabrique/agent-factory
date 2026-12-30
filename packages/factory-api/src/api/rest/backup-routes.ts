import { type BackUpAgent, type ConfigureBackupRepositories, type LoadAgent, RepositoryFailure } from '../../modules/backups/index.ts';
import type { Json } from '../../shared/json.ts';
import { isJsonObject } from '../../shared/json.ts';
import { usernameOf } from '../../shared/keycloak-access-token.ts';
import { pathOf, queryOf, type RequestHandler, readJson, sendJson } from '../http/index.ts';
import { createAgentLoadingHandler } from './agent-loading-route.ts';
import { createBackupRepositoriesHandler } from './backup-repositories-routes.ts';
import { sendUnknownAgent } from './unknown-agent.ts';

const BACKUP = /^\/api\/agents\/([^/]+)\/backup$/;

type Request = Parameters<RequestHandler>[0];
type Response = Parameters<RequestHandler>[1];

export type BackupUseCases = { backUpAgent: BackUpAgent; loadAgent: LoadAgent; configureBackupRepositories: ConfigureBackupRepositories };

export const createBackupHandlers = ({ backUpAgent, loadAgent, configureBackupRepositories }: BackupUseCases): RequestHandler[] => [
    createBackupHandler(backUpAgent),
    createAgentLoadingHandler(loadAgent),
    createBackupRepositoriesHandler(configureBackupRepositories)
];

// GET tells where the agent would go, for Paul to confirm; POST copies it there.
function createBackupHandler(backUpAgent: BackUpAgent): RequestHandler {
    return async (request, response) => {
        const agent = BACKUP.exec(pathOf(request))?.[1];
        if (agent === undefined) return false;
        if (request.method !== 'GET' && request.method !== 'POST') {
            response.writeHead(405, { allow: 'GET, POST' }).end();
            return true;
        }
        try {
            if (request.method === 'GET') await tellDestination(backUpAgent, agent, request, response);
            else await backUp(backUpAgent, agent, request, response);
        } catch (error) {
            console.error(`factory-api : sauvegarde de l'agent ${agent} : ${error instanceof Error ? error.message : error}`);
            const reason = error instanceof RepositoryFailure ? error.message : 'la sauvegarde est indisponible pour le moment';
            sendJson(response, 503, { error: reason });
        }
        return true;
    };
}

async function tellDestination(backUpAgent: BackUpAgent, agent: string, request: Request, response: Response): Promise<void> {
    const repository = queryOf(request).get('repository');
    if (!repository) return sendJson(response, 400, { error: 'dépôt attendu : ?repository=<nom>' });
    const outcome = await backUpAgent.destinationOf(agent, repository);
    if (outcome.status === 'found') sendJson(response, 200, outcome.destination);
    else sendNotDone(response, agent, outcome);
}

async function backUp(backUpAgent: BackUpAgent, agent: string, request: Request, response: Response): Promise<void> {
    const asked = (await readJson(request)) as Json | undefined;
    if (!isJsonObject(asked) || typeof asked.repository !== 'string' || !['string', 'undefined'].includes(typeof asked.folder))
        return sendJson(response, 400, { error: 'sauvegarde attendue : { "repository": "…", "folder": "…" }' });
    const folder = typeof asked.folder === 'string' ? asked.folder : undefined;
    const person = usernameOf(request.headers.authorization) ?? 'an agent creator';
    const outcome = await backUpAgent.execute({ agent, repository: asked.repository, folder, person });
    if (outcome.status === 'backed-up' || outcome.status === 'up-to-date') sendJson(response, 200, outcome);
    else sendNotDone(response, agent, outcome);
}

function sendNotDone(response: Response, agent: string, outcome: { status: 'unknown-agent' } | { status: 'refused'; reason: string }): void {
    if (outcome.status === 'refused') sendJson(response, 409, { error: outcome.reason });
    else sendUnknownAgent(response, `aucun agent « ${agent} »`);
}
