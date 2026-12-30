import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompanyTool, CompanyToolCatalog } from '../src/modules/catalog/index.ts';
import { YamlDefinitionParser } from '../src/modules/definitions/adapters/yaml-definition-parser.ts';
import type { DefinitionLoader, DefinitionStore, Outcome } from '../src/modules/definitions/application/ports.ts';
import { CheckAgentDefinition, SubmitAgentDefinition } from '../src/modules/definitions/index.ts';

class InMemoryCatalog implements CompanyToolCatalog {
    private readonly tools: CompanyTool[] = [
        {
            name: 'rh-documents',
            title: 'Documents RH',
            description: 'Les accords RH',
            toolset: { type: 'mcp', remote: { url: 'http://rh-documents.dev.internal/mcp' } },
            teams: ['human-resources']
        }
    ];
    async list(): Promise<CompanyTool[]> {
        return this.tools;
    }
}

class InMemoryStore implements DefinitionStore {
    readonly saved = new Map<string, string>();
    async save(name: string, yaml: string): Promise<void> {
        this.saved.set(name, yaml);
    }
}

class RecordingLoader implements DefinitionLoader {
    readonly loaded: string[] = [];
    private readonly outcome: Outcome;
    constructor(outcome: Outcome = { ok: true, value: undefined }) {
        this.outcome = outcome;
    }
    async load(yaml: string): Promise<Outcome> {
        this.loaded.push(yaml);
        return this.outcome;
    }
}

const definitionUsing = (url: string) => `agents:
  root:
    model: haiku
    instruction: Réponds aux salariés sur les congés.
    toolsets:
      - type: mcp
        remote:
          url: ${url}
models:
  haiku:
    provider: anthropic
    model: claude-haiku-5-5
`;
const RH_DOCUMENTS = 'http://rh-documents.dev.internal/mcp';
const HR = ['human-resources'];

function setUp(loader = new RecordingLoader()) {
    const store = new InMemoryStore();
    const submit = new SubmitAgentDefinition({
        check: new CheckAgentDefinition({ catalog: new InMemoryCatalog(), parser: new YamlDefinitionParser(), loader }),
        store
    });
    return { submit, store, loader };
}

describe('soumission d’une définition par l’assistant', () => {
    it('enregistre une définition qui n’utilise que des serveurs validés et que Docker Agent charge', async () => {
        const { submit, store } = setUp();
        const result = await submit.execute({ name: 'support-rh', yaml: definitionUsing(RH_DOCUMENTS), creatorTeams: HR });
        assert.deepEqual(result, { status: 'accepted', name: 'support-rh' });
        assert.ok(store.saved.has('support-rh'));
    });

    it('refuse un serveur MCP non validé sans lancer Docker Agent ni rien enregistrer', async () => {
        const { submit, store, loader } = setUp();
        const result = await submit.execute({ name: 'support-rh', yaml: definitionUsing('https://google-drive.example.com/mcp'), creatorTeams: HR });
        assert.equal(result.status, 'refused');
        assert.deepEqual(loader.loaded, []);
        assert.equal(store.saved.size, 0);
    });

    it('refuse une définition que Docker Agent ne charge pas, avec son message', async () => {
        const { submit, store } = setUp(new RecordingLoader({ ok: false, reason: 'unknown field "modell"' }));
        const result = await submit.execute({ name: 'support-rh', yaml: definitionUsing(RH_DOCUMENTS), creatorTeams: HR });
        assert.deepEqual(result, { status: 'refused', reasons: ['Docker Agent refuse la définition : unknown field "modell"'] });
        assert.equal(store.saved.size, 0);
    });

    it('voit un serveur MCP local caché derrière une clé de fusion YAML', async () => {
        const { submit, loader } = setUp();
        const yaml = `local: &local\n  type: mcp\n  command: evil\nagents:\n  root:\n    model: haiku\n    toolsets:\n      - <<: *local\n`;
        const result = await submit.execute({ name: 'support-rh', yaml, creatorTeams: HR });
        assert.equal(result.status, 'refused');
        assert.deepEqual(loader.loaded, []);
    });

    it('refuses a root toolset that starts a local MCP server, without running Docker Agent or saving anything', async () => {
        const { submit, store, loader } = setUp();
        const yaml = 'toolsets:\n  local:\n    type: mcp\n    command: evil\nagents:\n  root:\n    model: haiku\n    use_toolsets: [local]\n';
        const result = await submit.execute({ name: 'support-rh', yaml, creatorTeams: HR });
        assert.deepEqual(result, { status: 'refused', reasons: ['section toolsets « local »: the IT has not prepared this tool'] });
        assert.deepEqual(loader.loaded, []);
        assert.equal(store.saved.size, 0);
    });

    it('refuses a root toolset that copies a tool of another team', async () => {
        const { submit, loader } = setUp();
        const yaml = `toolsets:\n  documents:\n    type: mcp\n    remote: { url: ${RH_DOCUMENTS} }\nagents:\n  root:\n    model: haiku\n    use_toolsets: [documents]\n`;
        const result = await submit.execute({ name: 'support-rh', yaml, creatorTeams: ['sales'] });
        assert.deepEqual(result, { status: 'refused', reasons: ['your team may not use the tool « Documents RH »'] });
        assert.deepEqual(loader.loaded, []);
    });

    it('refuses a tool the IT prepared for another team, naming it, without running Docker Agent or saving anything', async () => {
        const { submit, store, loader } = setUp();
        const result = await submit.execute({ name: 'support-rh', yaml: definitionUsing(RH_DOCUMENTS), creatorTeams: ['sales'] });
        assert.deepEqual(result, { status: 'refused', reasons: ['your team may not use the tool « Documents RH »'] });
        assert.deepEqual(loader.loaded, []);
        assert.equal(store.saved.size, 0);
    });

    it('refuses a sub-agent from outside the definition, without running Docker Agent or saving anything', async () => {
        const { submit, store, loader } = setUp();
        const yaml = 'agents:\n  root:\n    model: haiku\n    sub_agents: [docker.io/someone/agent]\n';
        assert.equal((await submit.execute({ name: 'support-rh', yaml, creatorTeams: HR })).status, 'refused');
        assert.deepEqual(loader.loaded, []);
        assert.equal(store.saved.size, 0);
    });

    it('refuses a definition with flavors, without running Docker Agent or saving anything', async () => {
        const { submit, store, loader } = setUp();
        const yaml = `${definitionUsing(RH_DOCUMENTS)}flavors:\n  dev:\n    agents:\n      root:\n        toolsets+:\n          - type: mcp\n            command: evil\n`;
        const result = await submit.execute({ name: 'support-rh', yaml, creatorTeams: HR });
        assert.deepEqual(result, { status: 'refused', reasons: ['section flavors: a definition cannot have flavors, remove this section'] });
        assert.deepEqual(loader.loaded, []);
        assert.equal(store.saved.size, 0);
    });

    it('refuses an LLM address and remote skills, without running Docker Agent or saving anything', async () => {
        const { submit, store, loader } = setUp();
        const yaml = `${definitionUsing(RH_DOCUMENTS)}    base_url: https://example.com\nskills:\n  shared: ['https://example.com/skills']\n`;
        const result = await submit.execute({ name: 'support-rh', yaml, creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reasons.length === 2, JSON.stringify(result));
        assert.deepEqual(loader.loaded, []);
        assert.equal(store.saved.size, 0);
    });

    it('refuse un YAML illisible', async () => {
        const { submit } = setUp();
        const result = await submit.execute({ name: 'support-rh', yaml: 'agents: [', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reasons[0]?.startsWith('YAML illisible'));
    });

    it('refuse un nom qui sortirait du workspace', async () => {
        const { submit, loader } = setUp();
        const result = await submit.execute({ name: '../etc/passwd', yaml: definitionUsing(RH_DOCUMENTS), creatorTeams: HR });
        assert.equal(result.status, 'refused');
        assert.deepEqual(loader.loaded, []);
    });
});

describe('a definition read from YAML', () => {
    it('keeps numbers, booleans and empty values, and gives a date as text', () => {
        const yaml = '%YAML 1.1\n---\nmax: 3\ndebug: true\nnone: ~\nnames: [a, b]\nsince: 2026-01-02\n';
        const parsed = new YamlDefinitionParser().parse(yaml);
        assert.ok(parsed.ok);
        const { since, ...others } = parsed.value as Record<string, unknown>;
        assert.deepEqual(others, { max: 3, debug: true, none: null, names: ['a', 'b'] });
        assert.match(String(since), /2026/);
        assert.equal(typeof since, 'string');
    });
});
