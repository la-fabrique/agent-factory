import { createHttpServer } from './api/http/index.ts';
import { createAssistantToolsHandler } from './api/mcp/index.ts';
import {
    createAgentsHandler,
    createBackupHandlers,
    createCompanyToolsHandler,
    createEvaluationHandler,
    createSettingsHandler,
    createToolRequestsHandler,
    createWorkspaceHandler
} from './api/rest/index.ts';
import { AgentReadiness, DeclareAgentReady, DeleteAgent, ListAgents, ListToDo } from './modules/agents/index.ts';
import { readAppLinksFile } from './modules/app-links/adapters/app-links-file.ts';
import { ListAppLinks } from './modules/app-links/index.ts';
import { connectBackups } from './modules/backups/adapters/connect-backups.ts';
import { RegistryCompanyTools } from './modules/catalog/adapters/registry-company-tools.ts';
import { ListCompanyTools } from './modules/catalog/index.ts';
import { DockerAgentDryRun } from './modules/definitions/adapters/docker-agent-dry-run.ts';
import { YamlDefinitionParser } from './modules/definitions/adapters/yaml-definition-parser.ts';
import { CheckAgentDefinition, LoadAgent, ReadAgentTools, SubmitAgentDefinition } from './modules/definitions/index.ts';
import { AgentEvaluations, GiveAgentToEvaluate, TakeEvaluationResult } from './modules/evaluations/index.ts';
import { DeployerAgents } from './modules/publication/adapters/deployer-agents.ts';
import { OpenBaoCompanyToolAccess } from './modules/publication/adapters/openbao-company-tool-access.ts';
import { RegistryPublishedAgents } from './modules/publication/adapters/registry-published-agents.ts';
import { DeactivateAgents, llmAccessOf, PublishAgent, TrackPublishedAgents, UsableCompanyTools } from './modules/publication/index.ts';
import { RegistryToolRequests } from './modules/tool-requests/adapters/registry-tool-requests.ts';
import { FollowToolRequests, ForgetDeletedAgent, RequestTool } from './modules/tool-requests/index.ts';
import { PostgresAgentLocks } from './modules/workspaces/adapters/postgres-agent-locks.ts';
import { openDatabase } from './modules/workspaces/adapters/postgres-database.ts';
import { PostgresPublicationRecords } from './modules/workspaces/adapters/postgres-publication-records.ts';
import { PostgresWorkspaces } from './modules/workspaces/adapters/postgres-workspaces.ts';
import { AgentWorkspaces, ChangeAgent, isValidAgentName, ReadWorkspace, StartAgent, WriteWorkspaceFile } from './modules/workspaces/index.ts';
import { digestOf } from './shared/digest.ts';
import { keycloakAccessTokens } from './shared/keycloak-access-token.ts';
import { clientCredentialsToken } from './shared/keycloak-client-credentials.ts';

const env = process.env;
// No default for an address, a path or a token: a forgotten variable stops the start instead of pointing elsewhere.
function required(name: string): string {
    const value = env[name];
    if (!value) throw new Error(`${name} missing`);
    return value;
}

const port = Number(env.PORT ?? 8080);
const databaseUrl = required('DATABASE_URL');
const dockerAgentBinary = required('DOCKER_AGENT_BINARY');
const dryRunTimeoutMs = Number(env.DRY_RUN_TIMEOUT_MS ?? 30_000);

// Address of the company's chat, where a published agent opens; unset, the factory does not lead to the chat.
const chatUrl = env.CHAT_URL || undefined;
// The company's other apps, shown in the factory's menu; unset, none.
const listAppLinks = new ListAppLinks(await readAppLinksFile(env.APP_LINKS_FILE));
// Address of the factory UI, where Paul reads what the assistant wrote; unset, the assistant gets no link to give him.
const factoryUiUrl = env.FACTORY_UI_URL || undefined;

const keycloakIssuer = required('KEYCLOAK_ISSUER');

// The factory has agents run and withdrawn, reads the registry and requests tools as the platform's publisher, with its
// own Keycloak client: what Paul does goes through the factory's rules, never straight to the deployer or the registry.
const publisherToken = (scope: string) =>
    clientCredentialsToken({
        issuer: keycloakIssuer,
        clientId: required('FACTORY_API_CLIENT_ID'),
        clientSecret: required('FACTORY_API_CLIENT_SECRET'),
        scope
    });
const agentRegistryAccess = { url: new URL(required('AGENT_REGISTRY_URL')), token: publisherToken(env.AGENT_REGISTRY_SCOPE || 'agent-registry') };
const agentDeployerAccess = { url: new URL(required('AGENT_DEPLOYER_URL')), token: publisherToken(env.AGENT_DEPLOYER_SCOPE || 'agent-deployer') };
const catalog = new RegistryCompanyTools(agentRegistryAccess);
// The vault where the IT enters the access of each company tool: the factory only reads which values exist.
const vault = { url: new URL(required('OPENBAO_URL')), token: required('OPENBAO_TOKEN') };
const companyToolAccess = new OpenBaoCompanyToolAccess({ ...vault, mount: env.OPENBAO_COMPANY_TOOLS_MOUNT || 'company-tools' });

const listCompanyTools = new ListCompanyTools(catalog);
// An evaluator is optional: only when one is attached do its results show and block an agent from being ready.
// A mistyped value stops the start: read as "no evaluator", it would let an agent be ready on failing examples.
const evaluationRequired = env.EVALUATION_REQUIRED ?? '';
if (!['true', 'false', ''].includes(evaluationRequired)) throw new Error(`EVALUATION_REQUIRED must be true, false or empty, not "${evaluationRequired}"`);
const evaluatorAttached = evaluationRequired === 'true';
// The deployer and the evaluator create the agents' files from this database, each with a role that reads its part only.
const database = await openDatabase(databaseUrl, {
    deployer: required('AGENT_DEPLOYER_DATABASE_ROLE'),
    evaluator: evaluatorAttached ? required('EVALUATOR_DATABASE_ROLE') : undefined
});
const storage = new PostgresWorkspaces(database);
const workspaces = new AgentWorkspaces(storage);
const backups = connectBackups({
    database,
    vault: { ...vault, mount: env.OPENBAO_BACKUP_REPOSITORIES_MOUNT || 'backup-repositories' },
    workspaces,
    gitHostTimeoutMs: Number(env.GIT_HOST_TIMEOUT_MS ?? 30_000)
});
const readiness = new AgentReadiness(workspaces);
const toolRegistry = new RegistryToolRequests(agentRegistryAccess);
const followToolRequests = new FollowToolRequests(toolRegistry);
const forgetDeletedAgent = new ForgetDeletedAgent(toolRegistry);
const requestedTools = { list: () => followToolRequests.list() };
const evaluations = new AgentEvaluations(workspaces, evaluatorAttached);
const parser = new YamlDefinitionParser();
const checkAgentDefinition = new CheckAgentDefinition({
    catalog,
    parser,
    loader: new DockerAgentDryRun({ binary: dockerAgentBinary, timeoutMs: dryRunTimeoutMs, env })
});
const usableCompanyTools = new UsableCompanyTools({ catalog, access: companyToolAccess });
const readAgentTools = new ReadAgentTools({ catalog, parser, drafts: workspaces });
// An evaluator runs the agent with the access of its company tools: the factory gives their names only.
const giveAgentToEvaluate = new GiveAgentToEvaluate({
    store: workspaces,
    profiles: {
        needsOf: async (name, definition, creatorTeams) => {
            const parsed = parser.parse(definition);
            if (!parsed.ok) return `définition de l'agent « ${name} » illisible`;
            const llm = llmAccessOf(parsed.value);
            if (!llm.ok) return `modèle de l'agent « ${name} » : ${llm.reason}`;
            // The agent runs with the real access of its tools: what a publication checks is checked here too.
            try {
                const tools = await usableCompanyTools.of(parsed.value, creatorTeams);
                return typeof tools === 'string' ? tools : { llm: llm.access, tools: tools.map(tool => tool.name) };
            } catch (error) {
                return error instanceof Error ? error.message : String(error);
            }
        }
    }
});
const declareAgentReady = new DeclareAgentReady({ workspaces, requestedTools, evaluations });
const publishedAgents = new RegistryPublishedAgents(agentRegistryAccess);
const agentDeployer = new DeployerAgents({
    deployer: agentDeployerAccess,
    // Above the 360 s the deployer gives a start, pull of the image included: giving up earlier would also remove the
    // previous version, which still answers.
    readyTimeoutMs: Number(env.PUBLISHED_AGENT_READY_TIMEOUT_MS ?? 420_000)
});
const publicationRecords = new PostgresPublicationRecords(database);
const agentLocks = new PostgresAgentLocks(databaseUrl);
const readyMarks = { erase: (name: string) => workspaces.eraseReady(name) };
const listAgents = new ListAgents({
    workspaces,
    readiness,
    published: publishedAgents,
    requestedTools,
    evaluations,
    deactivations: { reasonOf: name => publicationRecords.deactivationOf(name) },
    publishedVersions: {
        isOurs: async name => (await publicationRecords.toolsOf(name)) !== undefined,
        digestOf: name => publicationRecords.publishedDigestOf(name)
    }
});

const server = createHttpServer(
    [
        createAssistantToolsHandler(
            {
                listCompanyTools,
                submitAgentDefinition: new SubmitAgentDefinition({
                    check: checkAgentDefinition,
                    store: { save: (name, yaml) => workspaces.saveDefinition(name, yaml) }
                }),
                loadAgent: new LoadAgent({ check: checkAgentDefinition, store: { create: (name, files) => workspaces.createWith(name, files) } }),
                declareAgentReady,
                publishAgent: new PublishAgent({
                    readiness,
                    // Only the draft that is still the definition declared ready is published: one submitted since is not.
                    definitions: {
                        of: async name => {
                            const [yaml, digest] = await Promise.all([workspaces.draftOf(name), workspaces.readyDigestOf(name)]);
                            if (yaml === undefined || digest !== digestOf(yaml)) return undefined;
                            const parsed = parser.parse(yaml);
                            return parsed.ok ? { definition: parsed.value, digest } : undefined;
                        }
                    },
                    versions: { freeze: (name, digest) => workspaces.freezeVersion(name, digest) },
                    owners: publishedAgents,
                    deployer: agentDeployer,
                    catalog,
                    access: companyToolAccess,
                    records: publicationRecords,
                    lock: agentLocks,
                    // Unset: the company names no group, and every agent is offered to everyone.
                    knownGroups: (env.AGENT_GROUPS ?? '')
                        .split(',')
                        .map(group => group.trim())
                        .filter(group => group !== '')
                }),
                startAgent: new StartAgent(storage),
                changeAgent: new ChangeAgent(storage),
                writeWorkspaceFile: new WriteWorkspaceFile(storage),
                requestTool: new RequestTool({
                    registry: toolRegistry,
                    preparedTools: { isPreparedFor: async (name, teams) => (await listCompanyTools.ofTeams(teams)).some(tool => tool.name === name) },
                    readyMarks,
                    isValidAgentName
                }),
                followToolRequests
            },
            { factoryUiUrl }
        ),
        createAgentsHandler(
            {
                listAgents,
                listToDo: new ListToDo(listAgents, evaluatorAttached),
                declareAgentReady,
                deleteAgent: new DeleteAgent({
                    platform: {
                        ownerOf: name => publishedAgents.ownerOf(name),
                        withdraw: name => agentDeployer.withdraw(name)
                    },
                    requestedTools: { forget: agent => forgetDeletedAgent.execute(agent) },
                    workspaces,
                    lock: agentLocks
                })
            },
            { chatUrl }
        ),
        createWorkspaceHandler(new ReadWorkspace(storage), workspaces),
        ...createBackupHandlers(backups),
        createEvaluationHandler({
            evaluations,
            evaluator: evaluatorAttached ? { giveAgentToEvaluate, takeEvaluationResult: new TakeEvaluationResult(workspaces) } : undefined
        }),
        createCompanyToolsHandler({ listCompanyTools, readAgentTools, workspaces }),
        createToolRequestsHandler(followToolRequests),
        createSettingsHandler({ chatUrl, evaluation: evaluatorAttached }, listAppLinks)
    ],
    {
        // The factory UI signs Paul in, and the chat exchanges his token for the assistant: both name factory-api
        // (FACTORY_API_AUDIENCE) among its audiences.
        checkAccessToken: keycloakAccessTokens({ issuer: keycloakIssuer, audience: env.FACTORY_API_AUDIENCE || 'factory-api' }),
        // The realm role of the agent creators: a person without it uses the published agents in the chat, not the factory.
        requiredRole: 'agent-editor',
        // The IT builds the tools the agents wait for: it follows their requests without creating agents. The settings
        // give it the links to the company's other apps.
        alsoOpenTo: [
            { role: 'resource-admin', path: '/api/tool-requests' },
            { role: 'resource-admin', path: '/api/settings' },
            { role: 'resource-admin', path: '/api/backup-repositories' },
            { role: 'platform-admin', path: '/api/backup-repositories' }
        ]
    }
);

// The IT withdraws a company tool outside the factory: each round withdraws the published agents that used it. A
// failed round (registry or deployer unreachable) is tried again at the next one.
const trackPublishedAgents = new TrackPublishedAgents({
    published: publishedAgents,
    owners: publishedAgents,
    definitions: {
        of: async name => {
            const yaml = await workspaces.draftOf(name);
            const parsed = yaml === undefined ? undefined : parser.parse(yaml);
            return parsed?.ok ? parsed.value : undefined;
        }
    },
    catalog,
    records: publicationRecords,
    lock: agentLocks
});
const deactivateAgents = new DeactivateAgents({
    records: publicationRecords,
    declared: catalog,
    deployer: agentDeployer,
    lock: agentLocks
});
const toolsCheckIntervalMs = Number(env.PUBLISHED_TOOLS_CHECK_INTERVAL_MS ?? 60_000);
const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
// Once is enough while the rounds succeed: every later publication records its agent's company tools.
let publishedAgentsTracked = false;
async function trackPublishedAgentsOnce(): Promise<void> {
    if (publishedAgentsTracked) return;
    try {
        const { tracked, unknown } = await trackPublishedAgents.execute();
        publishedAgentsTracked = true;
        if (tracked.length > 0) console.log(`factory-api : outils retenus pour les agents déjà publiés : ${tracked.join(', ')}`);
        if (unknown.length > 0) {
            console.error(
                `factory-api : agents publiés dont la factory n'a pas la définition, à supprimer ou à recréer : ${unknown.join(', ')}. Ils resteront publiés même si la DSI retire un de leurs outils.`
            );
        }
    } catch (error) {
        console.error(`factory-api : relevé des outils des agents déjà publiés : ${reasonOf(error)}`);
    }
}
async function checkPublishedTools(): Promise<void> {
    await trackPublishedAgentsOnce();
    try {
        const { deactivated, failures } = await deactivateAgents.execute();
        if (deactivated.length > 0) console.log(`factory-api : agents retirés, un de leurs outils a été retiré par la DSI : ${deactivated.join(', ')}`);
        for (const { name, reason } of failures) console.error(`factory-api : retrait de l'agent ${name} : ${reason}`);
    } catch (error) {
        console.error(`factory-api : vérification des outils des agents publiés : ${reasonOf(error)}`);
        // A publication may have failed to record its agent while the database was unreachable.
        publishedAgentsTracked = false;
    }
    setTimeout(checkPublishedTools, toolsCheckIntervalMs);
}
setTimeout(checkPublishedTools, toolsCheckIntervalMs);

server.listen(port, () => console.log(`factory-api : outils MCP de l'assistant sur :${port}/mcp, factory sur :${port}/api`));
