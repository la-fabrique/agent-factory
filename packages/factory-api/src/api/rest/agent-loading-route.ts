import { type LoadAgent, RepositoryFailure } from '../../modules/backups/index.ts';
import type { Json } from '../../shared/json.ts';
import { isJsonObject } from '../../shared/json.ts';
import { groupsOf } from '../../shared/keycloak-access-token.ts';
import { pathOf, type RequestHandler, readJson, sendJson } from '../http/index.ts';

const LOADINGS = '/api/agent-loadings';

// Not under /api/agents: "loadings" could name an agent there.
export function createAgentLoadingHandler(loadAgent: LoadAgent): RequestHandler {
    return async (request, response) => {
        if (pathOf(request) !== LOADINGS) return false;
        if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST' }).end();
            return true;
        }
        const asked = (await readJson(request)) as Json | undefined;
        if (
            !isJsonObject(asked) ||
            typeof asked.repository !== 'string' ||
            typeof asked.folder !== 'string' ||
            !['string', 'undefined'].includes(typeof asked.branch)
        ) {
            sendJson(response, 400, { error: 'chargement attendu : { "repository": "…", "folder": "…", "branch": "…" }' });
            return true;
        }
        const { repository, folder } = asked;
        // An empty branch is none chosen: the form sends what Paul typed.
        const branch = typeof asked.branch === 'string' && asked.branch.trim() !== '' ? asked.branch.trim() : undefined;
        try {
            const outcome = await loadAgent.execute({ repository, folder, branch, creatorTeams: groupsOf(request.headers.authorization) });
            if (outcome.status === 'loaded') sendJson(response, 201, outcome);
            else sendJson(response, 409, { error: outcome.reasons.join(' ; ') });
        } catch (error) {
            console.error(`factory-api : chargement du dossier ${folder} du dépôt ${repository} : ${error instanceof Error ? error.message : error}`);
            sendJson(response, 503, { error: error instanceof RepositoryFailure ? error.message : 'le chargement est indisponible pour le moment' });
        }
        return true;
    };
}
