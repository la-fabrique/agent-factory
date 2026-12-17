import type { AgentExamples } from '../../modules/evaluations/index.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';

const EXAMPLES = /^\/api\/agents\/([^/]+)\/examples$/;

// Read-only: only the assistant records examples and has the agent evaluated.
export function createExamplesHandler(examples: AgentExamples): RequestHandler {
    return async (request, response) => {
        const match = request.method === 'GET' ? EXAMPLES.exec(pathOf(request)) : null;
        if (match === null) return false;
        let agent: string;
        try {
            agent = decodeURIComponent(match[1] ?? '');
        } catch {
            sendJson(response, 404, { error: 'introuvable' });
            return true;
        }
        const reading = await examples.of(agent, request.headers.authorization);
        if (reading.status === 'unknown') {
            sendJson(response, 404, { error: reading.reason });
            return true;
        }
        const { status: _known, ...view } = reading;
        sendJson(response, 200, view);
        return true;
    };
}
