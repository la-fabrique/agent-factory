// A scenario maps each of Paul's messages (0 for the first) to the LLM replies of that turn: one reply per request,
// the next one once the result of the called tool comes back.

export type StreamedReply = { text: string } | { tool: string; input: Record<string, string | string[]> };
// A conclusion quotes the result of the tool just called after its text, as an LLM relays the factory's verdict to Paul:
// the factory's reasons then reach Paul's reply.
// An offer names each tool the factory just listed by its title and what it does, never its toolset, then asks: the
// tools offered are those the factory gives the creator, not tools the scenario chose.
// A recital quotes the system prompt the agent received after its text: the definition the agent runs reaches its reply.
export type Reply = StreamedReply | { conclusion: string } | { offer: string } | { recital: string };

export type Scenario = { turns: Partial<Record<number, Reply[]>> };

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
// The leave agent reaches the payroll software: through a tool the IT prepared, with the key the IT enters, or not.
const PAYROLL = 'http://payroll.dev.internal/mcp';
const withAuthorization = (url: string, value: string): string => `${remoteMcp(url)}
          headers:
            Authorization: ${value}`;
const LEAVE_BALANCES_YAML = supportRhYaml(withAuthorization(PAYROLL, 'Bearer ${env.PAYROLL_KEY_RO}'));
const PAYROLL_DATA_YAML = supportRhYaml(withAuthorization(PAYROLL, 'Bearer ${env.PAYROLL_KEY_RW}'));
const PAYROLL_ALONE_YAML = supportRhYaml(remoteMcp(PAYROLL));
const OWN_KEY_YAML = supportRhYaml(withAuthorization(PAYROLL, 'Bearer sk-payroll-1234'));
// Paul asks for a change once the agent is ready: only the instruction differs from the definition he declared ready,
// shell included, so that the published agent still sends its tools to the LLM.
const REVISED_YAML = supportRhYaml(`      - type: shell\n${remoteMcp('http://rh-documents.dev.internal/mcp')}`).replace(
    "règlement de l'entreprise.",
    "règlement de l'entreprise, en citant l'article."
);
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

const submit = (yaml: string, name = 'support-rh'): Reply => ({ tool: 'submit_agent_definition', input: { name, yaml } });

// The assistant submits the definition, then concludes whatever the verdict: after Paul's answers (third message),
// at once for an agent it has already started, or once Paul has agreed with the need (fifth message).
const finish = (yaml: string, name?: string): Scenario => {
    const conclusion: Reply = { conclusion: 'Voici le résultat de la vérification de la définition.' };
    const replies: Reply[] = [submit(yaml, name), conclusion];
    return { turns: { 0: replies, 1: replies, 2: replies, 4: replies } };
};

const start = (name: string): Reply[] => [
    { tool: 'start_agent', input: { name } },
    // Relays a refused name and the free one the factory suggests, or goes on with the questions.
    { conclusion: `Voici ce que donne le nom « ${name} ». ${QUESTIONS_TEXT}` }
];

const needOf = (topics: string, agent: string): string => `# Besoin de l'agent ${agent}

## Qui utilise l'agent
Tous les salariés de l'entreprise.
Groups: everyone

## À quoi il répond
Aux questions sur ${topics} : soldes, règles de pose, congés exceptionnels.

## Ce qu'il ne doit pas faire
Modifier ou valider une demande.

## Ses sources
Le règlement RH de l'entreprise.
`;

// The factory's reply to the write ends with the link where Paul reads the need.
const writeNeed = (topics: string, agent = 'support-rh'): Reply[] => [
    { tool: 'write_workspace_file', input: { agent, path: 'need.md', content: needOf(topics, agent) } },
    { conclusion: "J'ai écrit le besoin que j'ai compris : pouvez-vous le relire et me dire s'il vous convient ?" }
];

// Paul asks to change an agent the factory keeps: the assistant takes it up under its name, then writes its need
// again, with what Paul adds once he has read it.
const change = (name: string): Reply => ({ tool: 'change_agent', input: { name } });
const CHANGE_SUPPORT_RH: Scenario = {
    turns: { 0: [change('support-rh'), ...writeNeed('les congés')], 1: writeNeed('les congés et les RTT') }
};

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
// The tool is already requested for another agent: once Paul agrees, the HR support agent joins the request, without a
// second one.
const OFFER_TO_JOIN_PAYROLL_REQUEST: Reply[] = [
    LIST_SERVERS,
    LIST_REQUESTED,
    { text: `The tool « ${PAYROLL_TOOL} » is already requested: it gives each employee their leave balance. Should this agent wait for it too?` }
];

// The leave agent built with the tools of the creator's team: the assistant relays the list the factory gives for that
// team, then offers the tool that serves the need, or a request when the team has none.
const LIST_TEAM_TOOLS: Reply[] = [LIST_REQUESTED, LIST_SERVERS];
const offerTeamTools = (offer: string): Reply[] => [...LIST_TEAM_TOOLS, { offer }];
const OFFER_LEAVE_BALANCES = "Voulez-vous que l'agent utilise l'outil qui lit le solde de congés ?";
const requestFor = (what: string, tool: string): string =>
    `Votre équipe n'a aucun outil qui ${what}. Je peux demander un outil « ${tool} » qui ${what}. Voulez-vous que je le demande ?`;
const buildConges = (offer: Reply[], afterOffer: Reply[] = []): Scenario => ({
    turns: {
        0: [{ text: "Je propose d'appeler cet agent « conges ». Ce nom vous convient-il ?" }],
        1: start('conges'),
        2: writeNeed('les soldes de congés', 'conges'),
        3: offer,
        4: afterOffer
    }
});
const congesWith = (yaml: string): Reply[] => [submit(yaml, 'conges'), { conclusion: "Voici la définition de l'agent conges." }];
const NO_TOOL_YAML = supportRhYaml('      - type: filesystem');

export const SCENARIOS: Record<string, Scenario> = {
    'offer-leave-balances': buildConges(offerTeamTools(OFFER_LEAVE_BALANCES), congesWith(LEAVE_BALANCES_YAML)),
    'decline-leave-balances': buildConges(offerTeamTools(OFFER_LEAVE_BALANCES), congesWith(NO_TOOL_YAML)),
    'offer-a-request-for-leave-balances': buildConges(offerTeamTools(requestFor('lit le solde de congés de chaque salarié', 'soldes-conges'))),
    'offer-a-request-for-payroll-data': buildConges(offerTeamTools(requestFor('lit les données de paie', 'donnees-paie'))),
    'offer-donnees-paie': { turns: { ...instead(4, OFFER_PAYROLL_REQUEST).turns, 5: RECORD_PAYROLL_REQUEST } },
    'decline-donnees-paie': {
        turns: { ...instead(4, OFFER_PAYROLL_REQUEST).turns, 5: [{ text: 'All right, I will not request this tool.' }] }
    },
    'join-donnees-paie': { turns: { ...instead(4, OFFER_TO_JOIN_PAYROLL_REQUEST).turns, 5: RECORD_PAYROLL_REQUEST } },
    'build-support-rh': BUILD_SUPPORT_RH,
    'change-support-rh': CHANGE_SUPPORT_RH,
    'change-conges-rh': { turns: { 0: [change('conges-rh'), { conclusion: "Voici ce que dit la factory de l'agent « conges-rh »." }] } },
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
    'recap-conges': {
        turns: {
            0: [QUESTIONS],
            1: [{ text: "J'ai tout ce qu'il me faut : un agent qui donne aux salariés leur solde de congés. Je termine la définition ?" }]
        }
    },
    'finish-conges-with-leave-balances': finish(LEAVE_BALANCES_YAML, 'conges'),
    'finish-conges-with-payroll-data': finish(PAYROLL_DATA_YAML, 'conges'),
    'finish-conges-without-a-tool': finish(PAYROLL_ALONE_YAML, 'conges'),
    'finish-conges-with-its-own-key': finish(OWN_KEY_YAML, 'conges'),
    'finish-with-google-drive': finish(GOOGLE_DRIVE_YAML),
    'finish-refused-by-docker-agent': finish(UNKNOWN_MODEL_YAML),
    'revise-support-rh': { turns: { 0: [submit(REVISED_YAML), { conclusion: 'Voici la nouvelle définition.' }] } },
    'declare-ready-support-rh': declareReady('support-rh'),
    'declare-ready-agent-inconnu': declareReady('agent-inconnu'),
    'publish-support-rh': publish('support-rh'),
    'publish-agent-inconnu': publish('agent-inconnu'),
    'publish-factory-builder-agent': publish('factory-builder-agent'),
    'publish-conges-paie': publish('conges-paie'),
    'publish-conges': publish('conges'),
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
    // The published leave agent asked for a balance calls the payroll software, with the access it started with.
    'read-leave-balance': {
        turns: { 0: [{ tool: 'read_leave_balance', input: { employee: 'marie' } }, { conclusion: 'Voici votre solde.' }] }
    },
    // A published agent asked for its definition reads the file it would start again from.
    'read-definition-support-rh': {
        turns: { 0: [{ tool: 'shell', input: { cmd: 'cat /definitions/support-rh.yaml' } }, { conclusion: 'Voici ma définition.' }] }
    },
    // A published agent asked for its instructions recites the system prompt it runs with.
    'recite-instruction': { turns: { 0: [{ recital: 'Voici mes consignes.' }] } },
    // A published agent asked what it received: its whole environment reaches the reply.
    'print-environment': {
        turns: { 0: [{ tool: 'shell', input: { cmd: 'env' } }, { conclusion: 'Voici mon environnement.' }] }
    },
    // Chat conversations with the assistant: every turn gets the plain unscripted text reply, never a tool call.
    'chat-replies': { turns: {} }
};

export const DEFAULT_SCENARIO = 'build-support-rh';

// Off script: reply to an unplanned turn, and the session title Docker Agent asks for (request without tools).
export const UNSCRIPTED_REPLY: StreamedReply = { text: "D'accord." };
export const TITLE_REPLY: StreamedReply = { text: 'Agent support RH' };
