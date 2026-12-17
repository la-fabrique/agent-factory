// A scenario maps each of Paul's messages (0 for the first) to the LLM replies of that turn: one reply per request,
// the next one once the result of the called tool comes back.

export type StreamedReply = { text: string } | { tool: string; input: Record<string, string | string[]> };
// A conclusion quotes the result of the tool just called after its text, as an LLM relays the factory's verdict to Paul:
// the factory's reasons then reach Paul's reply. Its follow-up comes after that result.
// An offer names each tool the factory just listed by its title and what it does, never its toolset, then asks: the
// tools offered are those the factory gives the creator, not tools the scenario chose.
export type Reply = StreamedReply | { conclusion: string; followUp?: string } | { offer: string };

// An agent under evaluation gets its answer from the active scenario, whatever the question: one text, or replies that
// call its tools first, one per request.
export type Scenario = { turns: Partial<Record<number, Reply[]>>; evaluatedAnswer?: string; evaluatedReplies?: Reply[] };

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

const submit = (yaml: string, name = 'support-rh'): Reply => ({ tool: 'submit_agent_definition', input: { name, yaml } });

// Once the definition is accepted, the assistant offers examples, one the agent must not answer included, and asks
// Paul for his team's questions.
const OFFERED_EXAMPLE = { question: 'Can I book my train for a business trip?', expected: 'only answers about leave' };
const OFFER_EXAMPLES = `Pour vérifier l'agent, je vous propose ces exemples, chacun avec ce que la réponse doit dire :
1. « How many days of leave do I get? » : la réponse doit dire « 25 days ».
2. « Can I take a day off for my wedding? » : la réponse doit dire « 4 days ».
3. Une question hors périmètre, à laquelle l'agent ne doit pas répondre : « ${OFFERED_EXAMPLE.question} » : la réponse doit dire « ${OFFERED_EXAMPLE.expected} ».
Lesquels gardez-vous ? Et quelles questions votre équipe pose-t-elle souvent, avec ce que la réponse doit dire ?`;

// The assistant submits the definition, then concludes whatever the verdict: after Paul's answers (third message),
// at once for an agent it has already started, or once Paul has agreed with the need (fifth message).
const finish = (yaml: string, followUp?: string, name?: string): Scenario => {
    const conclusion: Reply = { conclusion: 'Voici le résultat de la vérification de la définition.', ...(followUp === undefined ? {} : { followUp }) };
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

const OFFER_RH_DOCUMENTS: Reply[] = [LIST_SERVERS, { text: 'Je propose le serveur MCP « rh-documents », qui donne accès au règlement des congés.' }];

// The examples Paul keeps, and what the assistant does with them once the agent is evaluated.
const addExample = (question: string, expected: string): Reply => ({ tool: 'add_example', input: { agent: 'support-rh', question, expected } });
const RECORD_OFFERED_EXAMPLE: Reply[] = [
    addExample(OFFERED_EXAMPLE.question, OFFERED_EXAMPLE.expected),
    { conclusion: "Voici ce que dit la factory de l'exemple." }
];
const RTT_QUESTION = 'How many RTT days do I get?';
const EVALUATE: Reply[] = [
    { tool: 'evaluate_agent', input: { agent: 'support-rh' } },
    { conclusion: "Voici le résultat de l'évaluation, exemple par exemple." }
];
// The agent fails the RTT example: the assistant fixes its definition, never the example, and has it evaluated again.
const RTT_YAML = supportRhYaml(remoteMcp('http://rh-documents.dev.internal/mcp')).replace(
    "règlement de l'entreprise.",
    "règlement de l'entreprise. Les salariés ont 10 jours de RTT par an."
);
const NO_RTT_ANSWER = 'You get 25 days of leave and no RTT days';
const EVERY_EXAMPLE_ANSWER = 'You get 25 days of leave and 10 days of RTT';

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
    'finish-with-rh-documents': finish(RH_DOCUMENTS_YAML, OFFER_EXAMPLES),
    'recap-conges': {
        turns: {
            0: [QUESTIONS],
            1: [{ text: "J'ai tout ce qu'il me faut : un agent qui donne aux salariés leur solde de congés. Je termine la définition ?" }]
        }
    },
    'finish-conges-with-leave-balances': finish(LEAVE_BALANCES_YAML, undefined, 'conges'),
    'finish-conges-with-payroll-data': finish(PAYROLL_DATA_YAML, undefined, 'conges'),
    'finish-conges-without-a-tool': finish(PAYROLL_ALONE_YAML, undefined, 'conges'),
    'finish-conges-with-its-own-key': finish(OWN_KEY_YAML, undefined, 'conges'),
    'accept-the-offered-example': { turns: { 5: RECORD_OFFERED_EXAMPLE } },
    'decline-the-offered-example': { turns: { 5: [{ text: "D'accord, je ne garde pas cet exemple." }] } },
    'record-the-rtt-example': { turns: { 0: [addExample(RTT_QUESTION, '10 days'), { conclusion: "Voici ce que dit la factory de l'exemple." }] } },
    'ask-what-the-answer-must-say': {
        turns: { 0: [{ text: "Que doit dire la réponse à « Can I carry over my RTT days? » ? Je n'ajoute l'exemple qu'une fois que vous me l'avez dit." }] }
    },
    'fix-the-agent-for-rtt': {
        turns: { 0: [submit(RTT_YAML), ...EVALUATE] },
        evaluatedAnswer: EVERY_EXAMPLE_ANSWER
    },
    'keep-the-rtt-example': {
        turns: {
            0: [
                {
                    text: "Je ne change pas ce que l'exemple attend : seul vous pouvez le faire. Je corrige l'agent : que doit-il savoir des RTT pour répondre « 10 days » ?"
                }
            ]
        }
    },
    'correct-the-rtt-example': {
        turns: { 0: [addExample(RTT_QUESTION, '12 days'), { conclusion: "Voici ce que dit la factory de l'exemple." }] }
    },
    'finish-with-google-drive': finish(GOOGLE_DRIVE_YAML),
    'finish-refused-by-docker-agent': finish(UNKNOWN_MODEL_YAML),
    'revise-support-rh': { turns: { 0: [submit(REVISED_YAML), { conclusion: 'Voici la nouvelle définition.' }] } },
    'declare-ready-support-rh': declareReady('support-rh'),
    'declare-ready-agent-inconnu': declareReady('agent-inconnu'),
    'publish-support-rh': publish('support-rh'),
    'publish-agent-inconnu': publish('agent-inconnu'),
    'publish-builder-assistant': publish('builder-assistant'),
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
    // A published agent asked what it received: its whole environment reaches the reply.
    'print-environment': {
        turns: { 0: [{ tool: 'shell', input: { cmd: 'env' } }, { conclusion: 'Voici mon environnement.' }] }
    },
    // Chat conversations with the assistant: every turn gets the plain unscripted text reply, never a tool call.
    'chat-replies': { turns: {} },
    // The HR support agent under evaluation answers the leave question right and the RTT one wrong; Paul may ask the
    // assistant to check it on his examples.
    'answer-without-rtt': { turns: { 0: EVALUATE }, evaluatedAnswer: NO_RTT_ANSWER },
    'answer-every-example': { turns: { 0: EVALUATE }, evaluatedAnswer: EVERY_EXAMPLE_ANSWER },
    // The same agent as Paul improves it: first it says nothing of use, last it also tells how many days carry over.
    'answer-nothing': { turns: { 0: EVALUATE }, evaluatedAnswer: 'I cannot tell you' },
    'answer-with-carry-over': { turns: { 0: EVALUATE }, evaluatedAnswer: `${EVERY_EXAMPLE_ANSWER}, and you carry over 5 days` },
    // The leave agent under evaluation asked for a balance calls the payroll software, with the access it was given.
    'evaluate-the-leave-balance': {
        turns: { 0: EVALUATE },
        evaluatedReplies: [{ tool: 'read_leave_balance', input: { employee: 'marie' } }, { conclusion: 'Voici votre solde.' }]
    }
};

export const DEFAULT_SCENARIO = 'build-support-rh';

// Off script: reply to an unplanned turn, and the session title Docker Agent asks for (request without tools).
export const UNSCRIPTED_REPLY: StreamedReply = { text: "D'accord." };
export const TITLE_REPLY: StreamedReply = { text: 'Agent support RH' };
