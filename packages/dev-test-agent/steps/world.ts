import { Before, BeforeStep, defineParameterType, setDefaultTimeout, setWorldConstructor, World } from '@cucumber/cucumber';
import { removeDeployedAgent, selectDeployerScenario } from './clients/agent-deployer.ts';
import { listFactoryPublishedAgents, SOMEONE as PAUL, sendToAgent } from './clients/agent-registry.ts';
import type { CompanyToolSummary, Evaluation, Factory, FactoryAgent, FactorySettings, OpenedTool, ToDo, ToolReply } from './clients/factory.ts';
import type { BackupOutcome, Destination, LoadingOutcome } from './clients/factory-backups.ts';
import { emptyFactory } from './clients/factory-database.ts';
import type { AgentReading, AgentToEvaluate } from './clients/factory-evaluation.ts';
import { emptyGitHost } from './clients/git-host.ts';
import { removeScenarioTools } from './clients/it.ts';
import { expectReplies, isRealLlm } from './clients/llm.ts';
import { removeRepositoryAccess } from './clients/platform-admin.ts';

// A real LLM turn can last a minute; a mock turn, a few seconds (Docker Agent dry-run included).
setDefaultTimeout(isRealLlm ? 300_000 : 30_000);

defineParameterType({ name: 'quoted', regexp: /"([^"]+)"/, transformer: (text: string) => text });

// Paul talks to the assistant in the chat, which reaches it over AG-UI under this name in the agent registry.
const ASSISTANT = 'factory-builder-agent';

export class ScenarioWorld extends World {
    private threadId: string | undefined;
    private replies: string[][] = [];
    /** A phrase such as 'the agent "x" is ready' sets up the state as a Given, and checks it as a Then. */
    stepRole: 'context' | 'outcome' = 'context';
    /** What Paul sees in the factory. */
    factory: Factory = 'with-chat';
    /** The language of the person's browser. */
    language = 'en';
    agents: FactoryAgent[] = [];
    mcpServers: { servers: CompanyToolSummary[] } | { unavailable: string } | undefined;
    settings: FactorySettings | undefined;
    /** The address Paul's browser goes to from the factory. */
    openedLink: string | undefined;
    /** What the last factory tool called for the assistant told it. */
    toolReply: ToolReply | undefined;
    /** The repository of the backups Paul last used. */
    backupRepository = 'agents-backup';
    /** Where the factory asked Paul to confirm the backup goes. */
    backupDestination: Destination | undefined;
    /** How the factory answered each backup Paul asked for. */
    backups: BackupOutcome[] = [];
    /** How the factory answered each loading Paul asked for. */
    loadings: LoadingOutcome[] = [];
    /** The repositories the factory offered Paul when he opened it. */
    offeredRepositories: string[] | undefined;
    /** Why the factory refused to configure a repository. */
    configurationRefusal: string | undefined;
    /** The agent's workspace Paul opened in the factory, and the file he opened in it. */
    workspace: { agent: string; files: string[]; file?: string } | undefined;
    /** The name the assistant proposed for the agent, before Paul agrees to it. */
    proposedName: string | undefined;
    /** The agent Paul asked the assistant to change: the conversation goes on from its need, not from a new agent. */
    changedAgent: string | undefined;
    /** The skill the assistant changed after the publication, as it was published. */
    changedSkill: { path: string; previous: string } | undefined;
    /** Whether a factory without an evaluator took the result it was given. */
    resultTaken: boolean | undefined;
    /** What the factory gave an evaluator that asked for an agent to evaluate. */
    agentToEvaluate: AgentToEvaluate | undefined;
    /** What an evaluator read of an agent in the factory. */
    agentReading: AgentReading | undefined;
    /** How the factory answered the last thing an evaluator asked, whatever it was. */
    evaluatorAnswer: (AgentToEvaluate | AgentReading)['status'] | 'missing' | undefined;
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
    /** The requested tool Paul opened in the factory. */
    openedTool: OpenedTool | undefined;
    /** The agent the scenario made ready: the one Paul asks to publish. */
    readyAgent = 'support-rh';
    /** The company tool of the agent the scenario published, whose withdrawal the factory must notice. */
    publishedTool: string | undefined;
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

    /** Every text the assistant wrote in the conversation. */
    conversationReplies(): string[] {
        return this.replies.flat();
    }
}

setWorldConstructor(ScenarioWorld);

BeforeStep(function (this: ScenarioWorld, { pickleStep }) {
    this.stepRole = pickleStep.type === 'Outcome' ? 'outcome' : 'context';
});

// Each scenario starts from the LLM mock's default replies, the registry's own agents and MCP servers only, no
// requested tool, no draft nor ready agent, and no configured repository, whatever the previous one selected, requested, prepared or published.
Before(async () => {
    await expectReplies('build-support-rh');
    for (const agent of await listFactoryPublishedAgents()) await removeDeployedAgent(agent);
    await removeScenarioTools();
    await removeRepositoryAccess();
    await selectDeployerScenario('dev');
    await emptyFactory();
    await emptyGitHost();
});
