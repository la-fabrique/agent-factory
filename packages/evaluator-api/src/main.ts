import { createHttpServer } from './api/http/index.ts';
import { createEvaluationToolsHandler } from './api/mcp/index.ts';
import { createEvaluationsHandler, createExamplesHandler } from './api/rest/index.ts';
import { FactoryAgents } from './modules/evaluations/adapters/factory-agents.ts';
import { RunnerEvaluations } from './modules/evaluations/adapters/runner-evaluations.ts';
import { VolumeEvaluations } from './modules/evaluations/adapters/volume-evaluations.ts';
import { AgentExamples, BrowseEvaluations, EvaluateAgent, RecordExample } from './modules/evaluations/index.ts';
import { keycloakAccessTokens } from './shared/keycloak-access-token.ts';
import { clientCredentialsToken } from './shared/keycloak-client-credentials.ts';

const env = process.env;
// No default for an address, a path or a token: a forgotten variable stops the start instead of pointing elsewhere.
function required(name: string): string {
    const value = env[name];
    if (!value) throw new Error(`${name} missing`);
    return value;
}

const keycloakIssuer = required('KEYCLOAK_ISSUER');
const factory = new FactoryAgents(new URL(required('FACTORY_API_URL')));
const store = new VolumeEvaluations(required('EVALUATIONS_DIR'));
// The runner accepts only a client's own token, with nobody behind it: the evaluator API calls it with its own client.
const runner = new RunnerEvaluations({
    runner: {
        url: new URL(required('EVALUATOR_RUNNER_URL')),
        token: clientCredentialsToken({
            issuer: keycloakIssuer,
            clientId: required('EVALUATOR_API_CLIENT_ID'),
            clientSecret: required('EVALUATOR_API_CLIENT_SECRET'),
            scope: env.EVALUATOR_RUNNER_SCOPE || 'evaluator-runner'
        })
    },
    image: required('PUBLISHED_AGENT_IMAGE'),
    // Above the runner's own timeout: a run it stops still gives its partial results or its reason.
    timeoutMs: Number(env.EVALUATION_TIMEOUT_MS ?? 600_000) + 60_000
});

const server = createHttpServer(
    [
        createEvaluationToolsHandler({ recordExample: new RecordExample({ factory, store }), evaluateAgent: new EvaluateAgent({ factory, store, runner }) }),
        createExamplesHandler(new AgentExamples({ factory, store })),
        createEvaluationsHandler(new BrowseEvaluations({ factory, store }))
    ],
    {
        // The chat exchanges the creator's token for the assistant, and the evaluator's screens sign the person in, both
        // with an audience that names the evaluator API and the factory, to which it relays the token.
        checkAccessToken: keycloakAccessTokens({ issuer: keycloakIssuer, audience: env.EVALUATOR_API_AUDIENCE || 'evaluator-api' }),
        requiredRole: 'agent-editor'
    }
);

const port = Number(env.PORT ?? 8080);
server.listen(port, () => console.log(`evaluator-api : outils MCP d'évaluation sur :${port}/mcp, exemples sur :${port}/api`));
