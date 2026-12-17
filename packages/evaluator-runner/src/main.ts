import { createHttpServer } from './api/http/index.ts';
import { createEvaluationHandler } from './api/rest/index.ts';
import { DockerAgentEval, reservedVariablesOf } from './modules/evaluations/adapters/docker-agent-eval.ts';
import { OpenBaoToolAccess } from './modules/evaluations/adapters/openbao-tool-access.ts';
import { VolumeWorkspaces } from './modules/evaluations/adapters/volume-workspaces.ts';
import { EvaluateAgents } from './modules/evaluations/index.ts';
import { keycloakClientTokens } from './shared/keycloak-client-token.ts';

const env = process.env;
// No default for an address, a path or a key: a forgotten variable stops the start instead of pointing elsewhere.
function required(name: string): string {
    const value = env[name];
    if (!value) throw new Error(`${name} missing`);
    return value;
}

const llmKey = required('EVALUATION_LLM_KEY');
const workspaces = new VolumeWorkspaces(required('DEFINITIONS_DIR'));
const evaluations = new EvaluateAgents({
    workspaces,
    // The IT's entries for the company tools, read with a token that may only read them.
    access: new OpenBaoToolAccess({
        url: new URL(required('OPENBAO_URL')),
        token: required('OPENBAO_TOKEN'),
        mount: env.OPENBAO_COMPANY_TOOLS_MOUNT || 'company-tools'
    }),
    runner: new DockerAgentEval({
        binary: required('DOCKER_AGENT_BINARY'),
        definitionPathOf: reference => workspaces.definitionPathOf(reference),
        baseImage: required('EVALUATION_BASE_IMAGE'),
        judgeModel: required('EVALUATION_JUDGE_MODEL'),
        containerRuntime: required('EVALUATION_CONTAINER_RUNTIME'),
        llmBaseUrl: required('LLM_BASE_URL'),
        llmKey,
        // Each example is one run of the agent, plus the image build on a first evaluation.
        timeoutMs: Number(env.EVALUATION_TIMEOUT_MS ?? 600_000),
        env
    }),
    reservedVariables: reservedVariablesOf(env),
    // Every evaluated agent holds the evaluation's LLM key, and may print it like a tool's access.
    secrets: [llmKey]
});

const checkAccessToken = keycloakClientTokens({ issuer: required('KEYCLOAK_ISSUER'), audience: env.EVALUATOR_RUNNER_AUDIENCE || 'evaluator-runner' });
createHttpServer([createEvaluationHandler(evaluations)], checkAccessToken).listen(Number(env.PORT ?? 8080));
