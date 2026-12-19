import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';

// Without a chatUrl, the factory does not offer to open the chat. evaluation: whether an evaluator is attached; without
// one, the factory's web app shows nothing of the evaluation.
export type FactorySettings = { chatUrl?: string; evaluation: boolean };

export function createSettingsHandler(settings: FactorySettings): RequestHandler {
    return async (request, response) => {
        if (request.method !== 'GET' || pathOf(request) !== '/api/settings') return false;
        sendJson(response, 200, settings);
        return true;
    };
}
