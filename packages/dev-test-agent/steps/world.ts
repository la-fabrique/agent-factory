import { Before, BeforeStep, defineParameterType, setDefaultTimeout, setWorldConstructor, World } from '@cucumber/cucumber';
import { removeDeployedAgent } from './clients/agent-deployer.ts';
import { listFactoryPublishedAgents, SOMEONE as PAUL, sendToAgent } from './clients/agent-registry.ts';
import { emptyDefinitions } from './clients/definitions-volume.ts';
import type { AgentExamples, EvaluationEntry, EvaluationRecord, EvaluatorAgent, ExampleHistory } from './clients/evaluator.ts';
import type { CompanyToolSummary, Evaluation, Factory, FactoryAgent, FactorySettings, OpenedTool, ToDo, ToolReply } from './clients/factory.ts';
import type { AgentToEvaluate } from './clients/factory-evaluation.ts';
import { removeScenarioTools } from './clients/it.ts';
import { expectReplies, isRealLlm } from './clients/llm.ts';
import { selectLlmKeyRegistryScenario } from './clients/llm-key-registry.ts';

// A real LLM turn can last a minute; a mock turn, a few seconds (Docker Agent dry-run included).
setDefaultTimeout(isRealLlm ? 300_000 : 30_000);

defineParameterType({ name: 'quoted', regexp: /"([^"]+)"/, transformer: (text: string) => text });

// Paul talks to the assistant in the chat, which reaches it over AG-UI under this name in the agent registry.
const ASSISTANT = 'builder-assistant';

export class ScenarioWorld extends World {
    private threadId: string | undefined;
    private replies: string[][] = [];
    /** Texts of the last reply of an agent reached in the chat. */
    agentReplies: string[] = [];
    /** A phrase such as 'the agent "x" is ready' sets up the state as a Given, and checks it as a Then. */
    stepRole: 'context' | 'outcome' = 'context';
    /** What Paul sees in the factory. */
    factory: Factory = 'with-chat';
    agents: FactoryAgent[] = [];
    mcpServers: { servers: CompanyToolSummary[] } | { unavailable: string } | undefined;
    settings: FactorySettings | undefined;
    /** The address Paul's browser goes to from the factory. */
    openedLink: string | undefined;
    /** What the last factory tool called for the assistant told it. */
    toolReply: ToolReply | undefined;
    /** The agent's workspace Paul opened in the factory, and the file he opened in it. */
    workspace: { agent: string; files: string[]; file?: string } | undefined;
    /** The name the assistant proposed for the agent, before Paul agrees to it. */
    proposedName: string | undefined;
    /** The evaluations of an agent Paul opened in the evaluator, the latest first. */
    evaluatorEvaluations: EvaluationEntry[] | undefined;
    /** The evaluation Paul opened in the evaluator. */
    evaluatorEvaluation: EvaluationRecord | undefined;
    /** The example Paul followed across the evaluations in the evaluator. */
    exampleHistory: ExampleHistory | undefined;
    /** The agents someone browses in the evaluator. */
    evaluatorAgents: EvaluatorAgent[] | undefined;
    /** The examples of an agent someone opened in the evaluator. */
    agentExamples: AgentExamples | undefined;
    /** Whether a factory without an evaluator took the result it was given. */
    resultTaken: boolean | undefined;
    /** What the factory gave an evaluator that asked for an agent to evaluate. */
    agentToEvaluate: AgentToEvaluate | undefined;
    /** Why the factory refused to declare the agent ready. */
    readyRefusal: string | undefined;
    /** Why the factory did not delete the agent. */
    deletionRefusal: string | undefined;
    /** The uid of each agent Paul deleted, by name. */
    deletedUids: Map<string, string> = new Map();
    /** The evaluation of an agent Paul opened in the factory. */
    evaluation: Evaluation | undefined;
    /** The factory's home page: what Paul has to do, the validated tools, and the requested ones. */
    home: { toDo: ToDo[]; validatedTools: number; requestedTools: string[] } | undefined;
    /** The ids of each published agent's LLM keys once it was published. */
    llmKeysAtPublication = new Map<string, string[]>();
    /** The requested tool Paul opened in the factory. */
    openedTool: OpenedTool | undefined;
    /** The agent the scenario made ready: the one Paul asks to publish. */
    readyAgent = 'support-rh';
    /** The company tool of the agent the scenario published, whose withdrawal the factory must notice. */
    publishedTool: string | undefined;
    /** The draft the scenario evaluates with its company tools: its calls to them happen during the evaluation. */
    evaluatedAgent: string | undefined;
    /** What the last page of the factory showed of the company tools: a list, one tool, or the tools of an agent. */
    companyTools: { page: 'list' | 'tool' | 'agent'; tools: CompanyToolSummary[]; agents: string[]; raw: string } | undefined;

    openConversation(): void {
        this.threadId = undefined;
        this.replies = [];
    }

    async paulWrites(text: string): Promise<void> {
        await this.writes(PAUL, text);
    }

    async writes(person: string, text: string): Promise<void> {
        const reply = await sendToAgent(ASSISTANT, text, this.threadId, person);
        this.threadId = reply.threadId;
        this.replies.push(reply.texts);
    }

    /** A reply that did not come from the assistant: the text of the tool it would have relayed. */
    receivesReply(text: string): void {
        this.replies.push([text]);
    }

    lastReplies(): string[] {
        return this.replies.at(-1) ?? [];
    }

    lastReply(): string {
        return this.lastReplies().join('\n');
    }

    /** The assistant's last reply in the chat or, in a scenario that called its tool directly, what the tool told it. */
    whatPaulIsTold(): string {
        return this.replies.length > 0 ? this.lastReply() : (this.toolReply?.text ?? '');
    }

    /** Every text the assistant wrote in the conversation. */
    conversationReplies(): string[] {
        return this.replies.flat();
    }
}

setWorldConstructor(ScenarioWorld);

BeforeStep(function (this: ScenarioWorld, { pickleStep }) {
    this.stepRole = pickleStep.type === 'Outcome' ? 'outcome' : 'context';
});

// Each scenario starts from the LLM mock's default replies, the registries' own agents and MCP servers only, no LLM
// key, no requested tool, and no draft nor ready agent, whatever the previous one selected, requested, prepared or
// published. The published agents are withdrawn first, by the deployer that runs them: it revokes their keys, and the
// definitions they mount are then emptied.
Before(async () => {
    await expectReplies('build-support-rh');
    for (const agent of await listFactoryPublishedAgents()) await removeDeployedAgent(agent);
    await removeScenarioTools();
    await selectLlmKeyRegistryScenario('dev');
    await emptyDefinitions();
});
