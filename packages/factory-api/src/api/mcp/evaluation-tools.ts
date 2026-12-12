import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import type { EvaluateAgent, EvaluationRun, ExampleRecord, ExampleView, RecordExample } from '../../modules/evaluations/index.ts';

export type EvaluationToolsUseCases = { recordExample: RecordExample; evaluateAgent: EvaluateAgent };

export function registerEvaluationTools(server: McpServer, { recordExample, evaluateAgent }: EvaluationToolsUseCases, creatorTeams: string[]): void {
    server.registerTool(
        'add_example',
        {
            description:
                "Ajoute à l'agent démarré un exemple de l'utilisateur : une question qu'on lui posera et ce que la réponse doit dire, dans les mots de l'utilisateur. La même question remplace son exemple. Les exemples restent dans la factory : l'agent publié ne les lit jamais.",
            inputSchema: {
                agent: z.string().describe("Nom de l'agent démarré (exemple : support-rh)"),
                question: z.string().describe('Question posée à l’agent (exemple : Combien de jours de RTT ai-je ?)'),
                expected: z.string().describe('Ce que la réponse doit dire (exemple : 10 jours)')
            }
        },
        async (example): Promise<CallToolResult> => toRecordResult(await recordExample.execute(example))
    );
    server.registerTool(
        'evaluate_agent',
        {
            description:
                "Évalue l'agent : chaque exemple de l'utilisateur est posé à sa dernière définition. Renvoie, exemple par exemple, s'il passe et pourquoi il échoue ; la factory montre le même détail. Un agent dont un exemple échoue ne peut pas être déclaré prêt. Prend une à plusieurs minutes.",
            inputSchema: { agent: z.string().describe("Nom de l'agent (exemple : support-rh)") }
        },
        async ({ agent }): Promise<CallToolResult> => toEvaluationResult(await evaluateAgent.execute({ agent, creatorTeams }))
    );
}

function toRecordResult(result: ExampleRecord): CallToolResult {
    if (result.status === 'recorded') {
        return { content: [{ type: 'text', text: `Exemple « ${result.question} » ajouté à l'agent « ${result.agent} ».` }], structuredContent: result };
    }
    return { content: [{ type: 'text', text: `Exemple non ajouté : ${result.reason}` }], structuredContent: result, isError: true };
}

function toEvaluationResult(result: EvaluationRun): CallToolResult {
    if (result.status === 'evaluated') {
        const lines = result.examples.map(lineOf);
        const text = [`Agent « ${result.agent} » évalué : ${result.passed} exemple(s) sur ${result.total} passent.`, ...lines].join('\n');
        return { content: [{ type: 'text', text }], structuredContent: result };
    }
    return { content: [{ type: 'text', text: `Agent non évalué : ${result.reason}` }], structuredContent: result, isError: true };
}

function lineOf({ question, expected, result }: ExampleView): string {
    if (result?.passed === true) return `- « ${question} » : passe.`;
    const mustSay = expected === '' ? '' : `, la réponse doit dire « ${expected} »`;
    return `- « ${question} » : échoue${mustSay}. Pourquoi : ${result?.reason ?? 'aucune raison donnée'}`;
}
