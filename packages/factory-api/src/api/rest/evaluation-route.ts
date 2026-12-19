import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AgentEvaluations, GiveAgentToEvaluate, TakeEvaluationResult } from '../../modules/evaluations/index.ts';
import type { Json } from '../../shared/json.ts';
import { groupsOf } from '../../shared/keycloak-access-token.ts';
import { pathOf, type RequestHandler, readJsonWithin, sendJson, TOO_LARGE } from '../http/index.ts';

// A result carries each example with the reason it fails: hundreds of them fit.
const MAX_RESULT_BYTES = 1024 * 1024;

const EVALUATION = /^\/api\/agents\/([^/]+)\/(evaluation|to-evaluate)$/;

/** Without an evaluator attached, no evaluator use case: nobody may read an agent to evaluate nor give a result. */
export type EvaluationUseCases = {
    evaluations: AgentEvaluations;
    evaluator?: { giveAgentToEvaluate: GiveAgentToEvaluate; takeEvaluationResult: TakeEvaluationResult };
};

// The factory UI reads the last result, only when an evaluator is attached. An evaluator reads the agent to evaluate and gives the result, with the token
// of the person who asked: the factory never calls an evaluator.
export function createEvaluationHandler(useCases: EvaluationUseCases): RequestHandler {
    return async (request, response) => {
        const match = EVALUATION.exec(pathOf(request));
        const agent = match === null ? undefined : decoded(match[1] ?? '');
        if (match === null || agent === undefined) {
            if (match !== null) sendJson(response, 404, { error: 'introuvable' });
            return match !== null;
        }
        const route = `${request.method} ${match[2]}`;
        const { evaluator } = useCases;
        if (route !== 'GET evaluation' && route !== 'GET to-evaluate' && route !== 'PUT evaluation') return false;
        // Not the word an evaluator drops its data on: a factory without an evaluator never says an agent is gone.
        if (evaluator === undefined) sendJson(response, 404, { error: 'aucun évaluateur n’est rattaché à la factory' });
        else if (route === 'GET evaluation') sendJson(response, 200, { agent, ...(await useCases.evaluations.viewOf(agent)) });
        else if (route === 'GET to-evaluate') await giveAgentToEvaluate(evaluator.giveAgentToEvaluate, agent, request, response);
        else await takeResult(evaluator.takeEvaluationResult, agent, request, response);
        return true;
    };
}

async function giveAgentToEvaluate(useCase: GiveAgentToEvaluate, agent: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
    const given = await useCase.execute({ agent, creatorTeams: groupsOf(request.headers.authorization) });
    // unknown: an evaluator drops what it kept of the agent only on this word, never on any 404.
    if (given.status === 'unknown') sendJson(response, 404, { error: given.reason, unknown: true });
    else if (given.status === 'refused') sendJson(response, 409, { error: given.reason, name: given.name, uid: given.uid });
    else sendJson(response, 200, { name: given.name, uid: given.uid, ...given.agent });
}

async function takeResult(useCase: TakeEvaluationResult, agent: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
    const body = await readJsonWithin(request, MAX_RESULT_BYTES);
    if (body === TOO_LARGE) {
        sendJson(response, 413, { error: 'le résultat dépasse 1 Mo' });
        return;
    }
    const taken = await useCase.execute(agent, body as Json | undefined);
    if (taken.status === 'taken') response.writeHead(204).end();
    else sendJson(response, taken.status === 'unknown' ? 404 : 400, { error: taken.reason });
}

function decoded(segment: string): string | undefined {
    try {
        return decodeURIComponent(segment);
    } catch {
        return undefined;
    }
}
