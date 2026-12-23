import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompanyTool, CompanyToolCatalog } from '../src/modules/catalog/index.ts';
import { YamlDefinitionParser } from '../src/modules/definitions/adapters/yaml-definition-parser.ts';
import type { DefinitionLoader, DefinitionStore, Outcome } from '../src/modules/definitions/application/ports.ts';
import { SubmitAgentDefinition } from '../src/modules/definitions/application/submit-agent-definition.ts';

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
    const submit = new SubmitAgentDefinition({ catalog: new InMemoryCatalog(), parser: new YamlDefinitionParser(), loader, store });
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

    it('refuses a tool the IT prepared for another team, naming it, without running Docker Agent or saving anything', async () => {
        const { submit, store, loader } = setUp();
        const result = await submit.execute({ name: 'support-rh', yaml: definitionUsing(RH_DOCUMENTS), creatorTeams: ['sales'] });
        assert.deepEqual(result, { status: 'refused', reasons: ['your team may not use the tool « Documents RH »'] });
        assert.deepEqual(loader.loaded, []);
        assert.equal(store.saved.size, 0);
    });

    it('refuse un YAML illisible', async () => {
        const { submit } = setUp();
        const result = await submit.execute({ name: 'support-rh', yaml: 'agents: [', creatorTeams: HR });
        assert.equal(result.status, 'refused');
    });

    it('refuse un nom qui sortirait du workspace', async () => {
        const { submit, loader } = setUp();
        const result = await submit.execute({ name: '../etc/passwd', yaml: definitionUsing(RH_DOCUMENTS), creatorTeams: HR });
        assert.equal(result.status, 'refused');
        assert.deepEqual(loader.loaded, []);
    });
});
