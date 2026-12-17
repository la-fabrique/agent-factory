import type { BrowseEvaluations, Reading } from '../../modules/evaluations/index.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';

const AGENTS = '/api/agents';
const EVALUATIONS = /^\/api\/agents\/([^/]+)\/evaluations$/;
const EVALUATION = /^\/api\/agents\/([^/]+)\/evaluations\/([^/]+)$/;
// An example is named by its question, the way Paul knows it.
const EXAMPLE = /^\/api\/agents\/([^/]+)\/examples\/([^/]+)$/;

// Read-only, like every screen of the evaluator: only the assistant records examples and has an agent evaluated.
export function createEvaluationsHandler(browse: BrowseEvaluations): RequestHandler {
    return async (request, response) => {
        if (request.method !== 'GET') return false;
        const path = pathOf(request);
        const as = request.headers.authorization;
        if (path === AGENTS) {
            sendJson(response, 200, { agents: await browse.agents(as) });
            return true;
        }
        const evaluations = segmentsOf(EVALUATIONS, path);
        if (evaluations !== undefined) return send(response, await browse.evaluationsOf(evaluations[0], as), value => ({ evaluations: value }));
        const evaluation = segmentsOf(EVALUATION, path);
        if (evaluation !== undefined) return send(response, await browse.evaluationOf(evaluation[0], evaluation[1], as), value => value);
        const example = segmentsOf(EXAMPLE, path);
        if (example !== undefined) return send(response, await browse.exampleOf(example[0], example[1], as), value => value);
        return false;
    };
}

function send<T extends object>(response: Parameters<RequestHandler>[1], reading: Reading<T> | undefined, body: (value: T) => object): true {
    if (reading === undefined || reading.status === 'unknown') sendJson(response, 404, { error: reading?.reason ?? 'introuvable' });
    else sendJson(response, 200, body(reading.value));
    return true;
}

// Undefined for another path; an undecodable segment reads as an agent no one has.
function segmentsOf(pattern: RegExp, path: string): [string, string] | undefined {
    const match = pattern.exec(path);
    if (match === null) return undefined;
    try {
        return [decodeURIComponent(match[1] ?? ''), decodeURIComponent(match[2] ?? '')];
    } catch {
        return ['', ''];
    }
}
