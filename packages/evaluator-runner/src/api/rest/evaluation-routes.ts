import type { EvaluateAgents, Start } from '../../modules/evaluations/index.ts';
import type { Json } from '../../shared/json.ts';
import { pathOf, type RequestHandler, readJson, sendJson } from '../http/index.ts';

const STATUS_OF_REFUSAL: Record<Exclude<Start, { ok: true }>['kind'], number> = { invalid: 400, unsupported: 409, unknown: 422 };

/** POST /evaluations and GET /evaluations/{id}, as the evaluator contract describes them. */
export function createEvaluationHandler(evaluations: EvaluateAgents): RequestHandler {
    return async (request, response) => {
        const path = pathOf(request);
        if (path === '/evaluations' && request.method === 'POST') {
            const start = await evaluations.start((await readJson(request)) as Json | undefined);
            if (start.ok) sendJson(response, 202, start.evaluation);
            else sendJson(response, STATUS_OF_REFUSAL[start.kind], { title: start.reason });
            return true;
        }
        const id = /^\/evaluations\/([^/]+)$/.exec(path)?.[1];
        if (id === undefined || request.method !== 'GET') return false;
        const evaluation = evaluations.find(decodeURIComponent(id));
        if (evaluation === undefined) sendJson(response, 404, { title: 'unknown evaluation' });
        else sendJson(response, 200, evaluation);
        return true;
    };
}
