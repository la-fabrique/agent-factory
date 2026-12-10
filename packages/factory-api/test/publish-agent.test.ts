import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AgentDefinitions, AgentDeployment, AgentReadiness, AgentRegistry } from '../src/modules/publication/index.ts';
import { PublishAgent } from '../src/modules/publication/index.ts';
import type { Json } from '../src/shared/json.ts';

const HAIKU: Json = { agents: { root: { model: 'haiku' } }, models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } } };
const LLM_URL = 'http://llm.internal:8080';
const RH_DOCUMENTS = 'http://rh-documents.internal/mcp';
const WITH_RH_DOCUMENTS: Json = {
    agents: {
        root: { model: 'haiku', toolsets: [{ type: 'mcp', remote: { url: RH_DOCUMENTS } }] },
        aide: { model: 'haiku', toolsets: [{ type: 'mcp', ref: 'rh' }] }
    },
    mcps: { rh: { remote: { url: RH_DOCUMENTS } } },
    models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } }
};

// Plateforme en mémoire : agents prêts et brouillons, leurs définitions, agents du registre et leurs déploiements.
function platform(
    options: {
        ready?: string[];
        drafts?: string[];
        definition?: Json;
        owners?: Record<string, 'factory' | 'other'>;
        registryDown?: boolean;
        neverAnswers?: boolean;
        validated?: { name: string; url: string }[];
    } = {}
) {
    const deployed = new Map<string, AgentDeployment>();
    const readiness: AgentReadiness = {
        of: async name => ((options.ready ?? ['support-rh']).includes(name) ? 'ready' : (options.drafts ?? []).includes(name) ? 'draft' : 'none')
    };
    const definitions: AgentDefinitions = { of: async () => ({ definition: options.definition ?? HAIKU, digest: 'sha256:d1' }) };
    const registry: AgentRegistry = {
        ownerOf: async name => {
            if (options.registryDown) throw new Error("registre d'agents injoignable");
            return options.owners?.[name];
        },
        deploy: async deployment => {
            if (options.neverAnswers) throw new Error("l'agent ne répond pas après 180 s");
            deployed.set(deployment.name, deployment);
        }
    };
    const catalog = { list: async () => options.validated ?? [{ name: 'rh-documents', url: RH_DOCUMENTS }] };
    return {
        deployed,
        publish: new PublishAgent({
            readiness,
            definitions,
            registry,
            catalog,
            llmBaseUrl: LLM_URL,
            knownGroups: ['human-resources', 'it', 'executive-committee']
        })
    };
}

describe('publier un agent', () => {
    it('déploie l’agent prêt avec sa définition déclarée prête', async () => {
        const { publish, deployed } = platform();
        assert.deepEqual(await publish.execute('support-rh'), { status: 'published', name: 'support-rh' });
        assert.equal(deployed.get('support-rh')?.digest, 'sha256:d1');
    });

    it('publie l’agent pour tout le monde quand aucun groupe n’est choisi', async () => {
        const { publish, deployed } = platform();
        await publish.execute('support-rh');
        assert.deepEqual(deployed.get('support-rh')?.groups, []);
    });

    it('publie l’agent pour les seuls groupes choisis, sans doublon', async () => {
        const { publish, deployed } = platform();
        await publish.execute('support-rh', ['human-resources', 'it', 'it']);
        assert.deepEqual(deployed.get('support-rh')?.groups, ['human-resources', 'it']);
    });

    it('refuse un groupe que la factory ne connaît pas, en donnant les groupes possibles, sans rien déployer', async () => {
        const { publish, deployed } = platform();
        const result = await publish.execute('support-rh', ['human-resources', 'finance']);
        assert.ok(result.status === 'refused' && result.reason.includes('finance') && result.reason.includes('executive-committee'));
        assert.doesNotMatch(result.status === 'refused' ? result.reason : '', /human-resources,.*finance/);
        assert.equal(deployed.size, 0);
    });

    it('rend les groupes pour lesquels un agent peut être publié', () => {
        assert.deepEqual(platform().publish.knownGroups(), ['human-resources', 'it', 'executive-committee']);
    });

    it('refuse un agent sans définition acceptée, sans rien déployer', async () => {
        const { publish, deployed } = platform();
        const result = await publish.execute('agent-inconnu');
        assert.ok(result.status === 'refused' && result.reason.includes('aucune définition acceptée'));
        assert.equal(deployed.size, 0);
    });

    it('refuse un agent en brouillon, sans rien déployer', async () => {
        const { publish, deployed } = platform({ ready: [], drafts: ['support-rh'] });
        const result = await publish.execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes('déclaré prêt'));
        assert.equal(deployed.size, 0);
    });

    it('refuse un nom invalide', async () => {
        const result = await platform().publish.execute('../etc');
        assert.ok(result.status === 'refused' && result.reason.includes("nom d'agent invalide"));
    });

    it('republie un agent que la factory a déjà publié', async () => {
        const { publish } = platform({ owners: { 'support-rh': 'factory' } });
        assert.equal((await publish.execute('support-rh')).status, 'published');
    });

    it('ne remplace jamais un agent de la plateforme que la factory n’a pas publié', async () => {
        const { publish, deployed } = platform({ ready: ['builder-assistant'], owners: { 'builder-assistant': 'other' } });
        const result = await publish.execute('builder-assistant');
        assert.ok(result.status === 'refused' && result.reason.includes('déjà pris'));
        assert.equal(deployed.size, 0);
    });

    it('ne déploie rien quand le registre d’agents est injoignable', async () => {
        const { publish, deployed } = platform({ registryDown: true });
        const result = await publish.execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes('injoignable'));
        assert.equal(deployed.size, 0);
    });

    it('refuse la publication d’un agent qui ne répond pas', async () => {
        const result = await platform({ neverAnswers: true }).publish.execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes("n'a pas démarré"));
    });
});

describe('donner à l’agent publié l’accès au LLM', () => {
    it('demande au registre une clé limitée aux modèles de la définition, et donne l’adresse du LLM', async () => {
        const { publish, deployed } = platform();
        await publish.execute('support-rh');
        const deployment = deployed.get('support-rh');
        assert.deepEqual(deployment?.llmKey, { env: ['ANTHROPIC_API_KEY'], models: ['claude-haiku-5-5'] });
        assert.deepEqual(deployment?.env, { ANTHROPIC_BASE_URL: LLM_URL });
    });

    it('refuse un fournisseur que le LLM de la plateforme ne sert pas, sans rien déployer', async () => {
        const { publish, deployed } = platform({ definition: { agents: { root: { model: 'openai/gpt-5' } } } });
        const result = await publish.execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes('« openai » non pris en charge'));
        assert.equal(deployed.size, 0);
    });
});

describe('nommer au registre les serveurs MCP de l’agent publié', () => {
    it('nomme une seule fois le serveur validé de chaque toolset mcp, retrouvé par son URL', async () => {
        const { publish, deployed } = platform({ definition: WITH_RH_DOCUMENTS });
        assert.equal((await publish.execute('support-rh')).status, 'published');
        assert.deepEqual(deployed.get('support-rh')?.mcpServers, ['rh-documents']);
    });

    it('ne nomme aucun serveur pour un agent sans toolset mcp', async () => {
        const { publish, deployed } = platform();
        await publish.execute('support-rh');
        assert.deepEqual(deployed.get('support-rh')?.mcpServers, []);
    });

    it('refuse un agent dont le serveur MCP n’est plus validé, sans rien déployer', async () => {
        const { publish, deployed } = platform({ definition: WITH_RH_DOCUMENTS, validated: [] });
        const result = await publish.execute('support-rh');
        assert.ok(result.status === 'refused' && result.reason.includes(`n'est plus validé : ${RH_DOCUMENTS}`));
        assert.equal(deployed.size, 0);
    });
});
