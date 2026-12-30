import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { LoadAgent, LoadingResult } from '../../modules/definitions/index.ts';
import { agentLinkOf } from './factory-links.ts';

export function registerLoadTool(server: McpServer, loadAgent: LoadAgent, creatorTeams: string[], factoryUiUrl: string | undefined): void {
    server.registerTool(
        'load_agent',
        {
            description:
                "Charge en une fois un agent que l'utilisateur garde déjà ailleurs, avec tous ses fichiers tels quels, définition comprise : il est vérifié comme tout autre agent, puis gardé en brouillon. Au premier refus, rien n'est gardé et le motif est rendu. Ne remplace jamais un agent de la factory. Pour un agent décrit dans la conversation, utiliser start_agent. Rend l'adresse où l'utilisateur lit l'agent dans la factory.",
            inputSchema: {
                name: z.string().describe("Nom de l'agent, celui du fichier de sa définition, en minuscules et tirets (exemple : support-rh)"),
                files: z
                    .array(
                        z.object({
                            path: z.string().describe("Chemin du fichier, relatif au dossier de l'agent (exemple : .agents/skills/<skill>/SKILL.md)"),
                            content: z.string().describe('Contenu complet du fichier, inchangé')
                        })
                    )
                    .describe("Tous les fichiers de l'agent, dont sa définition <nom>.yaml ; 100 Ko au plus en tout")
            }
        },
        async ({ name, files }): Promise<CallToolResult> => toLoadResult(await loadAgent.execute({ name, files, creatorTeams }), factoryUiUrl)
    );
}

function toLoadResult(result: LoadingResult, factoryUiUrl: string | undefined): CallToolResult {
    if (result.status === 'refused') {
        const text = ["Agent non chargé, rien n'est gardé :", ...result.reasons.map(reason => `- ${reason}`)].join('\n');
        return { content: [{ type: 'text', text }], structuredContent: result, isError: true };
    }
    const link = factoryUiUrl === undefined ? undefined : agentLinkOf(factoryUiUrl, result.name);
    const text = `Agent « ${result.name} » chargé : il est en brouillon dans la factory${link === undefined ? '.' : ` : ${link}`}`;
    return { content: [{ type: 'text', text }], structuredContent: link === undefined ? result : { ...result, link } };
}
