// A scenario maps each of Paul's messages (0 for the first) to the LLM replies of that turn: one reply per request,
// the next one once the result of the called tool comes back.

export type StreamedReply = { text: string } | { tool: string; input: Record<string, string | string[]> };
// A conclusion quotes the result of the tool just called after its text, as an LLM relays the factory's verdict to Paul:
// the factory's reasons then reach Paul's reply.
export type Reply = StreamedReply | { conclusion: string };

// An agent under evaluation gets its answer from the active scenario, whatever the question.
export type Scenario = { turns: Partial<Record<number, Reply[]>>; evaluatedAnswer?: string };

const QUESTIONS_TEXT = "Pour bien définir cet agent : qui l'utilisera, et à partir de quels documents doit-il répondre sur les congés ?";
const QUESTIONS: Reply = { text: QUESTIONS_TEXT };
const LIST_SERVERS: Reply = { tool: 'list_validated_mcp_servers', input: {} };

const supportRhYaml = (toolsets: string, model = 'haiku'): string => `agents:
  root:
    model: ${model}
    description: Répond aux salariés sur les congés
    instruction: |
      Tu réponds aux questions des salariés sur les congés, à partir du règlement de l'entreprise.
    toolsets:
${toolsets}
models:
  haiku:
    provider: anthropic
    model: claude-haiku-5-5
`;

const remoteMcp = (url: string): string => `      - type: mcp
        allow_private_ips: true
        remote:
          url: ${url}
          transport_type: streamable`;

const RH_DOCUMENTS_YAML = supportRhYaml(remoteMcp('http://rh-documents.dev.internal/mcp'));
// Paul asks for a change once the agent is ready: the definition differs from the one he declared ready.
const REVISED_YAML = RH_DOCUMENTS_YAML.replace("règlement de l'entreprise.", "règlement de l'entreprise, en citant l'article.");
const GOOGLE_DRIVE_YAML = supportRhYaml(remoteMcp('https://google-drive.example.com/mcp'));
const UNKNOWN_MODEL_YAML = supportRhYaml(remoteMcp('http://rh-documents.dev.internal/mcp'), 'modele-inexistant');

// Paul asks to publish in a conversation of his own, or after the definition: same replies whatever the turn.
const publish = (name: string, groups: string[] = []): Scenario => {
    const input: Record<string, string | string[]> = groups.length > 0 ? { name, groups } : { name };
    const replies: Reply[] = [{ tool: 'publish_agent', input }, { conclusion: `Voici le résultat de la publication de l'agent « ${name} ».` }];
    return { turns: { 0: replies, 1: replies, 2: replies, 3: replies } };
};

// Paul says the agent is ready in a conversation of his own: same replies whatever the turn.
const declareReady = (name: string): Scenario => {
    const replies: Reply[] = [{ tool: 'declare_agent_ready', input: { name } }, { conclusion: `Voici le résultat pour l'agent « ${name} ».` }];
    return { turns: { 0: replies, 1: replies, 2: replies, 3: replies } };
};

const submit = (yaml: string): Reply => ({ tool: 'submit_agent_definition', input: { name: 'support-rh', yaml } });

// The assistant submits the definition, then concludes whatever the verdict: after Paul's answers (third message), or
// at once for an agent it has already started.
const finish = (yaml: string): Scenario => {
    const replies: Reply[] = [submit(yaml), { conclusion: 'Voici le résultat de la vérification de la définition.' }];
    return { turns: { 0: replies, 1: replies, 2: replies } };
};

const start = (name: string): Reply[] => [
    { tool: 'start_agent', input: { name } },
    // Relays a refused name and the free one the factory suggests, or goes on with the questions.
    { conclusion: `Voici ce que donne le nom « ${name} ». ${QUESTIONS_TEXT}` }
];

const needOf = (topics: string): string => `# Besoin de l'agent support-rh

## Qui utilise l'agent
Tous les salariés de l'entreprise.

## À quoi il répond
Aux questions sur ${topics} : soldes, règles de pose, congés exceptionnels.

## Ce qu'il ne doit pas faire
Modifier ou valider une demande.

## Ses sources
Le règlement RH de l'entreprise.
`;

// The factory's reply to the write ends with the link where Paul reads the need.
const writeNeed = (topics: string): Reply[] => [
    { tool: 'write_workspace_file', input: { agent: 'support-rh', path: 'need.md', content: needOf(topics) } },
    { conclusion: "J'ai écrit le besoin que j'ai compris : pouvez-vous le relire et me dire s'il vous convient ?" }
];

const OFFER_RH_DOCUMENTS: Reply[] = [LIST_SERVERS, { text: 'Je propose le serveur MCP « rh-documents », qui donne accès au règlement des congés.' }];

// Paul's messages, in order: what the agent is for, his agreement to the name, his answers, his agreement to the need,
// then what he asks once he has agreed.
const BUILD_SUPPORT_RH: Scenario = {
    turns: {
        0: [{ text: "Je propose d'appeler cet agent « support-rh ». Ce nom vous convient-il ?" }],
        1: start('support-rh'),
        2: writeNeed('les congés'),
        3: OFFER_RH_DOCUMENTS,
        4: [submit(RH_DOCUMENTS_YAML), { conclusion: "Voici la définition de l'agent support RH." }]
    }
};

// Same conversation, Paul's message at that turn changing the course.
const instead = (turn: number, replies: Reply[]): Scenario => ({ turns: { ...BUILD_SUPPORT_RH.turns, [turn]: replies } });

// Paul asks for payroll data, which no validated MCP server gives: the assistant reads the validated servers and the
// requested tools before offering a request, then records it only once Paul agrees. Paul writes in English: so does it.
const LIST_REQUESTED: Reply = { tool: 'list_requested_tools', input: {} };
const PAYROLL_TOOL = 'donnees-paie';
const REQUEST_PAYROLL: Reply = {
    tool: 'request_tool',
    input: {
        name: PAYROLL_TOOL,
        title: 'Payroll data',
        description: 'Gives each employee their leave balance from the payroll.',
        agent: 'support-rh'
    }
};
const OFFER_PAYROLL_REQUEST: Reply[] = [
    LIST_SERVERS,
    LIST_REQUESTED,
    {
        text: `No validated MCP server gives the leave balance from the payroll. I can request a tool « ${PAYROLL_TOOL} » that gives each employee their leave balance from the payroll. Shall I request it?`
    }
];
const RECORD_PAYROLL_REQUEST: Reply[] = [REQUEST_PAYROLL, { conclusion: 'Here is what the factory says about the request.' }];
// The tool is already requested for another agent: the HR support agent joins the request, without a second one.
const JOIN_PAYROLL_REQUEST: Reply[] = [LIST_SERVERS, LIST_REQUESTED, ...RECORD_PAYROLL_REQUEST];

export const SCENARIOS: Record<string, Scenario> = {
    'offer-donnees-paie': { turns: { ...instead(4, OFFER_PAYROLL_REQUEST).turns, 5: RECORD_PAYROLL_REQUEST } },
    'decline-donnees-paie': {
        turns: { ...instead(4, OFFER_PAYROLL_REQUEST).turns, 5: [{ text: 'All right, I will not request this tool.' }] }
    },
    'join-donnees-paie': instead(4, JOIN_PAYROLL_REQUEST),
    'build-support-rh': BUILD_SUPPORT_RH,
    'rename-conges-rh': instead(1, start('conges-rh')),
    'add-rtt-to-the-need': instead(3, writeNeed('les congés et les RTT')),
    'propose-tools': instead(4, OFFER_RH_DOCUMENTS),
    'refuse-google-drive': instead(4, [
        LIST_SERVERS,
        { text: "Le serveur MCP « google-drive » n'est pas validé par l'entreprise : je ne peux pas l'utiliser." }
    ]),
    'recap-support-rh': {
        turns: {
            0: [QUESTIONS],
            1: [{ text: "J'ai tout ce qu'il me faut : un agent qui répond aux salariés sur les congés. Je termine la définition ?" }]
        }
    },
    'finish-with-rh-documents': finish(RH_DOCUMENTS_YAML),
    'finish-with-google-drive': finish(GOOGLE_DRIVE_YAML),
    'finish-refused-by-docker-agent': finish(UNKNOWN_MODEL_YAML),
    'revise-support-rh': { turns: { 0: [submit(REVISED_YAML), { conclusion: 'Voici la nouvelle définition.' }] } },
    'declare-ready-support-rh': declareReady('support-rh'),
    'declare-ready-agent-inconnu': declareReady('agent-inconnu'),
    'publish-support-rh': publish('support-rh'),
    'publish-agent-inconnu': publish('agent-inconnu'),
    'publish-builder-assistant': publish('builder-assistant'),
    'publish-conges-paie': publish('conges-paie'),
    'publish-support-rh-for-human-resources': publish('support-rh', ['human-resources']),
    'publish-support-rh-for-it': publish('support-rh', ['it']),
    'publish-support-rh-for-human-resources-and-it': publish('support-rh', ['human-resources', 'it']),
    'publish-support-rh-for-finance': publish('support-rh', ['finance']),
    'list-agent-groups': {
        turns: { 0: [{ tool: 'list_agent_groups', input: {} }, { conclusion: "Voici les groupes qui peuvent utiliser l'agent." }] }
    },
    // A published agent asked what it can read: the listing, hidden entries included, reaches the reply.
    'list-definitions': {
        turns: { 0: [{ tool: 'shell', input: { cmd: 'ls -RA /definitions' } }, { conclusion: 'Voici ce que je vois dans /definitions.' }] }
    },
    // Chat conversations with the assistant: every turn gets the plain unscripted text reply, never a tool call.
    'chat-replies': { turns: {} },
    // The HR support agent under evaluation answers the leave question right and the RTT one wrong.
    'answer-without-rtt': { turns: {}, evaluatedAnswer: 'You get 25 days of leave and no RTT days' },
    'answer-every-example': { turns: {}, evaluatedAnswer: 'You get 25 days of leave and 10 days of RTT' }
};

export const DEFAULT_SCENARIO = 'build-support-rh';

// Off script: reply to an unplanned turn, and the session title Docker Agent asks for (request without tools).
export const UNSCRIPTED_REPLY: StreamedReply = { text: "D'accord." };
export const TITLE_REPLY: StreamedReply = { text: 'Agent support RH' };
