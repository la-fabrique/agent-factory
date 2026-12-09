import type { ListValidatedMcpServers } from '../../modules/catalog/index.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';

// 503 when the agent registry does not answer: the factory says the list is unavailable, not that it is empty.
export function createMcpServersHandler(listValidatedMcpServers: ListValidatedMcpServers): RequestHandler {
    return async (request, response) => {
        if (request.method !== 'GET' || pathOf(request) !== '/api/mcp-servers') return false;
        try {
            sendJson(response, 200, { servers: await listValidatedMcpServers.execute() });
        } catch (error) {
            sendJson(response, 503, { error: error instanceof Error ? error.message : String(error) });
        }
        return true;
    };
}
