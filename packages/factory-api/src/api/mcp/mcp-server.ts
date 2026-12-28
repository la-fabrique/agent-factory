import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { DeclareAgentReady, ReadyDeclaration } from '../../modules/agents/index.ts';
import type { ListCompanyTools } from '../../modules/catalog/index.ts';
import type { SubmissionResult, SubmitAgentDefinition } from '../../modules/definitions/index.ts';
import type { PublicationResult, PublishAgent } from '../../modules/publication/index.ts';
import type { FollowToolRequests, RequestOutcome, RequestTool } from '../../modules/tool-requests/index.ts';
import {
    type AgentChange,
    type AgentSkill,
    type AgentStart,
    type ChangeAgent,
    type FileWrite,
    NEED_PATH,
    type StartAgent,
    type WriteWorkspaceFile
} from '../../modules/workspaces/index.ts';
import { groupsOf } from '../../shared/keycloak-access-token.ts';
import { pathOf, type RequestHandler } from '../http/index.ts';

export type AssistantToolsUseCases = {
    listCompanyTools: ListCompanyTools;
    submitAgentDefinition: SubmitAgentDefinition;
    declareAgentReady: DeclareAgentReady;
    publishAgent: PublishAgent;
    startAgent: StartAgent;
    changeAgent: ChangeAgent;
    writeWorkspaceFile: WriteWorkspaceFile;
    requestTool: RequestTool;
    followToolRequests: FollowToolRequests;
};

// Where Paul reads the workspace; unset, the assistant gets no link to give him.
export type AssistantToolsSettings = { factoryUiUrl?: string };

const MCP_PATH = '/mcp';

// No MCP session: each request gets its own MCP server, so nothing is kept between calls. The token is the creator's,
// relayed by the assistant, and already checked: its groups are the creator's teams.
export function createAssistantToolsHandler(useCases: AssistantToolsUseCases, settings: AssistantToolsSettings): RequestHandler {
    return async (request, response) => {
        if (pathOf(request) !== MCP_PATH) return false;
        const server = buildMcpServer(useCases, settings, groupsOf(request.headers.authorization));
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
        response.on('close', () => {
            void transport.close();
            void server.close();
        });
        await server.connect(transport);
        await transport.handleRequest(request, response);
        return true;
    };
}

function buildMcpServer(useCases: AssistantToolsUseCases, settings: AssistantToolsSettings, creatorTeams: string[]): McpServer {
    const { listCompanyTools, submitAgentDefinition, declareAgentReady, publishAgent } = useCases;
    const server = new McpServer({ name: 'factory-api', version: '0.1.0' });
    registerWorkspaceTools(server, useCases, settings);
    registerRequestTools(server, useCases, creatorTeams);
    server.registerTool(
        'list_validated_mcp_servers',
        {
            description:
                "Liste les outils que l'IT de l'entreprise a préparés pour l'équipe de l'utilisateur, chacun avec son toolset. L'agent produit n'atteint un logiciel de l'entreprise que par eux : recopier le toolset tel quel dans la définition (seuls tools et instruction peuvent être ajoutés), sans rien changer à son accès.",
            annotations: { readOnlyHint: true }
        },
        async (): Promise<CallToolResult> => {
            const servers = await listCompanyTools.preparedTools(creatorTeams);
            return { content: [{ type: 'text', text: JSON.stringify(servers, null, 2) }], structuredContent: { servers } };
        }
    );
    server.registerTool(
        'submit_agent_definition',
        {
            description:
                "Soumet la définition YAML Docker Agent de l'agent produit. Elle est refusée si un toolset atteint un logiciel autrement que par un outil préparé par l'IT pour l'équipe de l'utilisateur, avec un accès écrit dans la définition, ou si Docker Agent ne peut pas la charger ; le motif est rendu pour corriger et resoumettre.",
            inputSchema: {
                name: z.string().describe("Nom court de l'agent, en minuscules et tirets (exemple : support-rh)"),
                yaml: z.string().describe('Définition YAML Docker Agent complète')
            }
        },
        async ({ name, yaml }): Promise<CallToolResult> => toToolResult(await submitAgentDefinition.execute({ name, yaml, creatorTeams }))
    );
    server.registerTool(
        'declare_agent_ready',
        {
            description:
                "Déclare prêt le dernier brouillon de l'agent, à la demande de l'utilisateur seulement : seul un agent prêt se publie. Un nouveau brouillon le remet en brouillon. Le motif d'un refus est rendu.",
            inputSchema: { name: z.string().describe("Nom de l'agent (exemple : support-rh)") }
        },
        async ({ name }): Promise<CallToolResult> => toReadyResult(await declareAgentReady.execute(name))
    );
    server.registerTool(
        'list_agent_groups',
        {
            description:
                "Liste les groupes de l'entreprise pour lesquels un agent peut être publié : l'utilisateur choisit parmi eux qui peut utiliser son agent dans le chat (aucun, un ou plusieurs ; aucun : tout le monde).",
            annotations: { readOnlyHint: true }
        },
        async (): Promise<CallToolResult> => {
            const groups = publishAgent.knownGroups();
            return { content: [{ type: 'text', text: JSON.stringify(groups) }], structuredContent: { groups } };
        }
    );
    server.registerTool(
        'publish_agent',
        {
            description:
                "Publie l'agent que l'utilisateur a déclaré prêt, pour les groupes qu'il a choisis : il tourne sur la plateforme et il est proposé dans le chat sous ce nom aux membres de ces groupes, ou à tout le monde sans groupe. Republier remplace l'agent publié et ses groupes. Le motif d'un refus est rendu.",
            inputSchema: {
                name: z.string().describe("Nom de l'agent prêt (exemple : support-rh)"),
                groups: z
                    .array(z.string())
                    .optional()
                    .describe(
                        'Groupes choisis par l\'utilisateur parmi ceux de list_agent_groups (exemple : ["human-resources"]) ; absent ou vide : tout le monde'
                    )
            }
        },
        async ({ name, groups }): Promise<CallToolResult> => toPublicationResult(await publishAgent.execute({ name, groups: groups ?? [], creatorTeams }))
    );
    return server;
}

function registerWorkspaceTools(
    server: McpServer,
    { startAgent, changeAgent, writeWorkspaceFile }: AssistantToolsUseCases,
    settings: AssistantToolsSettings
): void {
    server.registerTool(
        'change_agent',
        {
            description:
                "Rend le besoin, la définition et les skills actuels d'un agent que la factory connaît déjà, sans rien changer : pour le modifier, ou seulement pour les relire (publication, outil prêt). L'agent garde son nom et son workspace : ne pas proposer de nom ni appeler start_agent. Un agent inconnu est refusé.",
            inputSchema: { name: z.string().describe("Nom de l'agent à relire ou à modifier (exemple : support-rh)") },
            annotations: { readOnlyHint: true }
        },
        async ({ name }): Promise<CallToolResult> => toChangeResult(await changeAgent.execute(name), settings)
    );
    server.registerTool(
        'start_agent',
        {
            description:
                "Démarre l'agent sous le nom convenu avec l'utilisateur : son workspace est créé et il apparaît « en cours » dans la factory. Le nom est rendu lisible (« Congés RH » devient conges-rh) ; un nom déjà pris est refusé, avec un nom libre proposé.",
            inputSchema: { name: z.string().describe("Nom de l'agent convenu avec l'utilisateur (exemple : support-rh)") }
        },
        async ({ name }): Promise<CallToolResult> => toStartResult(await startAgent.execute(name))
    );
    server.registerTool(
        'write_workspace_file',
        {
            description:
                "Écrit un fichier du workspace de l'agent démarré (exemples : need.md, .agents/skills/<skill>/SKILL.md), en remplaçant le précédent. La définition YAML ne s'écrit pas ainsi : elle se soumet avec submit_agent_definition. Rend l'adresse où l'utilisateur lit le fichier dans la factory.",
            inputSchema: {
                agent: z.string().describe("Nom de l'agent démarré (exemple : support-rh)"),
                path: z.string().describe('Chemin du fichier, relatif au workspace (exemple : need.md)'),
                content: z.string().describe('Contenu complet du fichier')
            }
        },
        async ({ agent, path, content }): Promise<CallToolResult> => toWriteResult(await writeWorkspaceFile.execute({ agent, path, content }), settings)
    );
}

function registerRequestTools(server: McpServer, { requestTool, followToolRequests }: AssistantToolsUseCases, creatorTeams: string[]): void {
    server.registerTool(
        'list_requested_tools',
        {
            description:
                "Liste les outils déjà demandés à la factory et pas encore validés : nom, description de ce qu'ils doivent faire, état, agents qui les attendent. À consulter avant de proposer une demande d'outil : si l'un d'eux sert le besoin, il ne se demande pas une deuxième fois, l'agent s'y ajoute avec request_tool sous ce nom.",
            annotations: { readOnlyHint: true }
        },
        async (): Promise<CallToolResult> => {
            const tools = await followToolRequests.list();
            return { content: [{ type: 'text', text: JSON.stringify(tools, null, 2) }], structuredContent: { tools } };
        }
    );
    server.registerTool(
        'request_tool',
        {
            description:
                "Demande à la factory un outil qu'aucun serveur MCP validé ne fournit, pour l'agent qui en a besoin, une fois que l'utilisateur est d'accord. L'agent attend l'outil et ne peut plus être déclaré prêt tant que l'entreprise ne l'a pas validé. Un outil déjà demandé n'est pas demandé deux fois : l'agent s'ajoute à ceux qui l'attendent. Un nom déjà pris est refusé : en choisir un autre.",
            inputSchema: {
                name: z.string().describe("Nom de l'outil, qu'il gardera une fois validé (exemple : donnees-paie)"),
                title: z.string().optional().describe("Titre lisible de l'outil (exemple : Données de paie)"),
                description: z.string().describe("Ce que l'outil doit faire, pour la personne qui le construira"),
                agent: z.string().describe("Nom de l'agent qui en a besoin (exemple : support-rh)")
            }
        },
        async (request): Promise<CallToolResult> => toRequestResult(await requestTool.execute({ ...request, creatorTeams }))
    );
}

function toRequestResult(result: RequestOutcome): CallToolResult {
    if (result.status === 'requested') {
        const others = result.neededBy.filter(agent => agent !== result.agent);
        const text =
            others.length === 0
                ? `Outil « ${result.name} » demandé : l'agent « ${result.agent} » l'attend dans la factory.`
                : `Outil « ${result.name} » déjà demandé pour ${others.map(agent => `« ${agent} »`).join(', ')} : l'agent « ${result.agent} » l'attend aussi dans la factory.`;
        return { content: [{ type: 'text', text }], structuredContent: result };
    }
    return { content: [{ type: 'text', text: `Outil non demandé : ${result.reason}` }], structuredContent: result, isError: true };
}

function toChangeResult(result: AgentChange, { factoryUiUrl }: AssistantToolsSettings): CallToolResult {
    if (result.status === 'refused') {
        return { content: [{ type: 'text', text: `Agent non repris : ${result.reason}` }], structuredContent: result, isError: true };
    }
    const link = result.need === undefined || factoryUiUrl === undefined ? undefined : fileLinkOf(factoryUiUrl, result.name, NEED_PATH);
    const need = result.need === undefined ? 'Aucun besoin écrit.' : `Besoin actuel${link === undefined ? '' : ` (${link})`} :\n${result.need}`;
    const definition = result.definition === undefined ? 'Aucune définition acceptée.' : `Définition actuelle :\n${result.definition}`;
    const skills = result.skills.length === 0 ? ['Aucun skill.'] : result.skills.map(skill => skillText(skill, result.name, factoryUiUrl));
    const text = [`Agent « ${result.name} » repris sous son nom.`, need, definition, ...skills].join('\n\n');
    return { content: [{ type: 'text', text }], structuredContent: link === undefined ? result : { ...result, link } };
}

function skillText({ name, path, content }: AgentSkill, agent: string, factoryUiUrl: string | undefined): string {
    const link = factoryUiUrl === undefined ? '' : `, ${fileLinkOf(factoryUiUrl, agent, path)}`;
    return `Skill « ${name} » actuel (${path}${link}) :\n${content}`;
}

function toStartResult(result: AgentStart): CallToolResult {
    if (result.status === 'started') {
        return { content: [{ type: 'text', text: `Agent « ${result.name} » démarré : il est en cours dans la factory.` }], structuredContent: result };
    }
    return { content: [{ type: 'text', text: `Agent non démarré : ${result.reason}` }], structuredContent: result, isError: true };
}

function toWriteResult(result: FileWrite, { factoryUiUrl }: AssistantToolsSettings): CallToolResult {
    if (result.status === 'refused') {
        return { content: [{ type: 'text', text: `Fichier non écrit : ${result.reason}` }], structuredContent: result, isError: true };
    }
    const link = factoryUiUrl === undefined ? undefined : fileLinkOf(factoryUiUrl, result.agent, result.path);
    const text = `Fichier « ${result.path} » écrit dans le workspace de l'agent « ${result.agent} »${link === undefined ? '.' : ` : ${link}`}`;
    return { content: [{ type: 'text', text }], structuredContent: link === undefined ? result : { ...result, link } };
}

function fileLinkOf(factoryUiUrl: string, agent: string, path: string): string {
    const link = new URL(`agents/${encodeURIComponent(agent)}`, factoryUiUrl.endsWith('/') ? factoryUiUrl : `${factoryUiUrl}/`);
    link.searchParams.set('file', path);
    return link.href;
}

function toToolResult(result: SubmissionResult): CallToolResult {
    if (result.status === 'accepted') {
        return { content: [{ type: 'text', text: `Définition « ${result.name} » acceptée et enregistrée.` }], structuredContent: result };
    }
    const text = ['Définition refusée :', ...result.reasons.map(reason => `- ${reason}`)].join('\n');
    return { content: [{ type: 'text', text }], structuredContent: result, isError: true };
}

function toReadyResult(result: ReadyDeclaration): CallToolResult {
    if (result.status === 'ready') {
        return { content: [{ type: 'text', text: `Agent « ${result.name} » prêt : il peut être publié.` }], structuredContent: result };
    }
    return { content: [{ type: 'text', text: `Agent non déclaré prêt : ${result.reason}` }], structuredContent: result, isError: true };
}

function toPublicationResult(result: PublicationResult): CallToolResult {
    if (result.status === 'published') {
        return { content: [{ type: 'text', text: `Agent « ${result.name} » publié : il est proposé dans le chat.` }], structuredContent: result };
    }
    return { content: [{ type: 'text', text: `Agent non publié : ${result.reason}` }], structuredContent: result, isError: true };
}
