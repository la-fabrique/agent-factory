import type { AgentEvaluations } from '../../modules/evaluations/index.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';

const EVALUATION = /^\/api\/agents\/([^/]+)\/evaluation$/;

// Read-only: only the assistant records examples and has the agent evaluated.
export function createEvaluationHandler(evaluations: AgentEvaluations): RequestHandler {
    return async (request, response) => {
        const match = request.method === 'GET' ? EVALUATION.exec(pathOf(request)) : null;
        if (match === null) return false;
        let agent: string;
        try {
            agent = decodeURIComponent(match[1] ?? '');
        } catch {
            sendJson(response, 404, { error: 'introuvable' });
            return true;
        }
        sendJson(response, 200, { agent, ...(await evaluations.viewOf(agent)) });
        return true;
    };
}
