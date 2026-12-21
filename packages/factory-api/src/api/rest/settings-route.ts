import type { AppLink, ListAppLinks } from '../../modules/app-links/index.ts';
import { groupsOf } from '../../shared/keycloak-access-token.ts';
import { pathOf, type RequestHandler, sendJson } from '../http/index.ts';

// Without a chatUrl, the factory does not offer to open the chat. evaluation: whether an evaluator is attached; without
// one, the factory's web app shows nothing of the evaluation.
type DeploymentSettings = { chatUrl?: string; evaluation: boolean };

/** appLinks: the company's other apps meant for the person's groups. */
export type FactorySettings = DeploymentSettings & { appLinks: AppLink[] };

export function createSettingsHandler(settings: DeploymentSettings, listAppLinks: ListAppLinks): RequestHandler {
    return async (request, response) => {
        if (request.method !== 'GET' || pathOf(request) !== '/api/settings') return false;
        const answer: FactorySettings = { ...settings, appLinks: listAppLinks.ofGroups(groupsOf(request.headers.authorization)) };
        sendJson(response, 200, answer);
        return true;
    };
}
