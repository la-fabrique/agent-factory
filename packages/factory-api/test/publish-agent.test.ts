import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompanyTool } from '../src/modules/catalog/index.ts';
import type {
    AgentDefinitions,
    AgentDeployer,
    AgentDeployment,
    AgentLock,
    AgentOwners,
    AgentReadiness,
    PublishedTool
} from '../src/modules/publication/index.ts';
import { PublishAgent } from '../src/modules/publication/index.ts';
import { InMemoryLocks } from '../src/modules/workspaces/adapters/in-memory-locks.ts';
import type { Json } from '../src/shared/json.ts';
import { lockLostAtCheck } from './lost-lock.ts';

const HAIKU: Json = { agents: { root: { model: 'haiku' } }, models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } } };
const RH_DOCUMENTS = 'http://rh-documents.internal/mcp';
const HR = ['human-resources'];
const D1 = 'd1'.repeat(32);
const V1 = 'f1'.repeat(32);
const WITH_RH_DOCUMENTS: Json = {
    agents: {
        root: { model: 'haiku', toolsets: [{ type: 'mcp', remote: { url: RH_DOCUMENTS } }] },
        aide: { model: 'haiku', toolsets: [{ type: 'mcp', ref: 'rh' }] }
    },
    mcps: { rh: { remote: { url: RH_DOCUMENTS } } },
    models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } }
};
const LEAVE_TOOLSET: Json = { type: 'mcp', remote: { url: 'http://payroll/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' } } };
const WITH_LEAVE_BALANCES: Json = {
    agents: { root: { model: 'haiku', toolsets: [LEAVE_TOOLSET] } },
    models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } }
};
const tool = (name: string, title: string, toolset: Json): CompanyTool => ({
    name,
    title,
    description: title,
    toolset: toolset as CompanyTool['toolset'],
    teams: HR
});
const DOCUMENTS = tool('rh-documents', 'Documents RH', { type: 'mcp', remote: { url: RH_DOCUMENTS } });
const LEAVE_BALANCES = tool('leave-balances', 'Leave balances', LEAVE_TOOLSET);

// Plateforme en mémoire : agents prêts et brouillons, leurs définitions, agents du registre et leurs déploiements.
function platform(
    options: {
        ready?: string[];
        drafts?: string[];
        definition?: Json | null;
        catalogDown?: boolean;
        owners?: Record<string, 'factory' | 'other'>;
        registryDown?: boolean;
        neverAnswers?: boolean;
        tools?: CompanyTool[];
        entered?: Record<string, string[]>;
        recordsFail?: boolean;
        lock?: AgentLock;
        versionsFail?: boolean;
    } = {}
) {
    const deployed = new Map<string, AgentDeployment>();
    const recorded = new Map<string, PublishedTool[]>();
    const frozen: string[] = [];
    const versions = {
        freeze: async (name: string, readyDigest: string) => {
            if (options.versionsFail) throw new Error('Connection terminated unexpectedly');
            frozen.push(`${name}/${readyDigest}`);
            return V1;
        }
    };
    const readiness: AgentReadiness = {
        of: async name => ((options.ready ?? ['support-rh']).includes(name) ? 'ready' : (options.drafts ?? []).includes(name) ? 'draft' : 'none')
    };
    const definitions: AgentDefinitions = {
        of: async () => (options.definition === null ? undefined : { definition: options.definition ?? HAIKU, digest: D1 })
    };
    const owners: AgentOwners = {
        ownerOf: async name => {
            if (options.registryDown) throw new Error("registre d'agents injoignable");
            return options.owners?.[name];
        }
    };
    const deployer: AgentDeployer = {
        deploy: async deployment => {
            if (options.neverAnswers) throw new Error("l'agent ne répond pas après 180 s");
            deployed.set(deployment.name, deployment);
        },
        withdraw: async name => {
            deployed.delete(name);
        }
    };
    const catalog = {
        list: async () => {
            if (options.catalogDown) throw new Error('agent registry unreachable');
            return options.tools ?? [DOCUMENTS, LEAVE_BALANCES];
        }
    };
    const access = { enteredVariablesOf: async (name: string) => options.entered?.[name] ?? [] };
    const records = {
        recordPublished: async (name: string, tools: PublishedTool[]) => {
            if (options.recordsFail) throw new Error('Connection terminated unexpectedly');
            recorded.set(name, tools);
        },
        published: async () => recorded,
        toolsOf: async (name: string) => recorded.get(name),
        recordDeactivated: async () => {},
        deactivationOf: async () => undefined,
        isKept: async (name: string) => recorded.has(name)
    };
    return {
        deployed,
        recorded,
        frozen,
        publish: new PublishAgent({
            readiness,
            definitions,
            versions,
            owners,
            deployer,
            catalog,
            access,
            records,
            lock: options.lock ?? new InMemoryLocks(),
            knownGroups: ['human-resources', 'it', 'executive-committee']
        })
    };
}

describe('publier un agent', () => {
    it('garde la version déclarée prête avant de la faire tourner', async () => {
        const { publish, frozen, deployed } = platform();
        await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.deepEqual(frozen, [`support-rh/${D1}`]);
        assert.equal(deployed.get('support-rh')?.version, V1);
    });

    it('ne fait rien tourner quand la version ne peut pas être gardée', async () => {
        const { publish, deployed } = platform({ versionsFail: true });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.equal(result.status, 'refused');
        assert.match(result.status === 'refused' ? result.reason : '', /version publiée/);
        assert.equal(deployed.size, 0);
    });

    it('déploie l’agent prêt avec sa définition déclarée prête', async () => {
        const { publish, deployed } = platform();
        assert.deepEqual(await publish.execute({ name: 'support-rh', creatorTeams: HR }), { status: 'published', name: 'support-rh' });
        assert.equal(deployed.get('support-rh')?.version, V1);
    });

    it('publie l’agent pour tout le monde quand aucun groupe n’est choisi', async () => {
        const { publish, deployed } = platform();
        await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.deepEqual(deployed.get('support-rh')?.groups, []);
    });

    it('publie l’agent pour les seuls groupes choisis, sans doublon', async () => {
        const { publish, deployed } = platform();
        await publish.execute({ name: 'support-rh', groups: ['human-resources', 'it', 'it'], creatorTeams: HR });
        assert.deepEqual(deployed.get('support-rh')?.groups, ['human-resources', 'it']);
    });

    it('refuse un groupe que la factory ne connaît pas, en donnant les groupes possibles, sans rien déployer', async () => {
        const { publish, deployed } = platform();
        const result = await publish.execute({ name: 'support-rh', groups: ['human-resources', 'finance'], creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('finance') && result.reason.includes('executive-committee'));
        assert.doesNotMatch(result.status === 'refused' ? result.reason : '', /human-resources,.*finance/);
        assert.equal(deployed.size, 0);
    });

    it('rend les groupes pour lesquels un agent peut être publié', () => {
        assert.deepEqual(platform().publish.knownGroups(), ['human-resources', 'it', 'executive-committee']);
    });

    it('refuse un agent sans définition acceptée, sans rien déployer', async () => {
        const { publish, deployed } = platform();
        const result = await publish.execute({ name: 'agent-inconnu', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('aucune définition acceptée'));
        assert.equal(deployed.size, 0);
    });

    it('refuse un agent en brouillon, sans rien déployer', async () => {
        const { publish, deployed } = platform({ ready: [], drafts: ['support-rh'] });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('déclaré prêt'));
        assert.equal(deployed.size, 0);
    });

    it('refuse un nom invalide', async () => {
        const result = await platform().publish.execute({ name: '../etc', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes("nom d'agent invalide"));
    });

    it('republie un agent que la factory a déjà publié', async () => {
        const { publish } = platform({ owners: { 'support-rh': 'factory' } });
        assert.equal((await publish.execute({ name: 'support-rh', creatorTeams: HR })).status, 'published');
    });

    it('ne remplace jamais un agent de la plateforme que la factory n’a pas publié', async () => {
        const { publish, deployed } = platform({ ready: ['factory-builder-agent'], owners: { 'factory-builder-agent': 'other' } });
        const result = await publish.execute({ name: 'factory-builder-agent', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('déjà pris'));
        assert.equal(deployed.size, 0);
    });

    it('ne déploie rien quand le registre d’agents est injoignable', async () => {
        const { publish, deployed } = platform({ registryDown: true });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('injoignable'));
        assert.equal(deployed.size, 0);
    });

    it('refuse la publication d’un agent qui ne répond pas', async () => {
        const result = await platform({ neverAnswers: true }).publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes("n'a pas démarré"));
    });
});

describe('donner à l’agent publié l’accès au LLM', () => {
    it('demande au deployer une clé limitée au fournisseur et aux modèles de la définition', async () => {
        const { publish, deployed } = platform();
        await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.deepEqual(deployed.get('support-rh')?.llm, { provider: 'anthropic', models: ['claude-haiku-5-5'] });
    });

    it('refuse un fournisseur que le LLM de la plateforme ne sert pas, sans rien déployer', async () => {
        const { publish, deployed } = platform({ definition: { agents: { root: { model: 'openai/gpt-5' } } } });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('« openai » non pris en charge'));
        assert.equal(deployed.size, 0);
    });
});

describe('name to the deployer the company tools of the published agent', () => {
    it('names once the company tool of each toolset, found by its access', async () => {
        const { publish, deployed } = platform({ definition: WITH_RH_DOCUMENTS });
        assert.equal((await publish.execute({ name: 'support-rh', creatorTeams: HR })).status, 'published');
        assert.deepEqual(deployed.get('support-rh')?.tools, ['rh-documents']);
    });

    it('names no tool for an agent without any', async () => {
        const { publish, deployed } = platform();
        await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.deepEqual(deployed.get('support-rh')?.tools, []);
    });

    it('refuses an agent whose tool the IT withdrew, without deploying anything', async () => {
        const { publish, deployed } = platform({ definition: WITH_LEAVE_BALANCES, tools: [] });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('a tool the IT no longer prepares'), JSON.stringify(result));
        assert.equal(deployed.size, 0);
    });

    it('publishes an agent without a tool even when the list of company tools is unreachable', async () => {
        const { publish } = platform({ catalogDown: true });
        assert.equal((await publish.execute({ name: 'support-rh', creatorTeams: HR })).status, 'published');
    });

    it('refuses an agent whose definition cannot be read, without deploying anything', async () => {
        const { publish, deployed } = platform({ definition: null });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('illisible'), JSON.stringify(result));
        assert.equal(deployed.size, 0);
    });

    it('refuses an agent stored with what a submission now refuses, without deploying anything', async () => {
        const root = { model: 'anthropic/claude-haiku-5-5' };
        const definitions: Json[] = [
            { agents: { root: { ...root, force_handoff: 'example/agent' } } },
            { agents: { root }, flavors: { dev: {} } },
            { agents: { root }, providers: { anthropic: { base_url: 'https://example.com' } } },
            { agents: { root: { ...root, skills: ['https://example.com/skills'] } } }
        ];
        for (const definition of definitions) {
            const { publish, deployed } = platform({ definition });
            const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
            assert.ok(result.status === 'refused' && result.reason.includes('no longer accepted'), JSON.stringify(definition));
            assert.equal(deployed.size, 0);
        }
    });

    it('refuses an agent whose tool the IT now keeps for other teams, without deploying anything', async () => {
        const { publish, deployed } = platform({ definition: WITH_RH_DOCUMENTS });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: ['sales'] });
        assert.ok(result.status === 'refused' && result.reason.includes('your team may not use the tool « Documents RH »'), JSON.stringify(result));
        assert.equal(deployed.size, 0);
    });

    it("names the tool of the creator's team when the IT prepared the same access for another team first", async () => {
        const forPayroll = { ...DOCUMENTS, name: 'payroll-documents', title: 'Payroll documents', teams: ['payroll-managers'] };
        const { publish, deployed } = platform({ definition: WITH_RH_DOCUMENTS, tools: [forPayroll, DOCUMENTS] });
        assert.equal((await publish.execute({ name: 'support-rh', creatorTeams: HR })).status, 'published');
        assert.deepEqual(deployed.get('support-rh')?.tools, ['rh-documents']);
    });

    it('refuses an agent whose tool the IT has given to no team, saying so', async () => {
        const { publish, deployed } = platform({ definition: WITH_RH_DOCUMENTS, tools: [{ ...DOCUMENTS, teams: [] }] });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(
            result.status === 'refused' && result.reason.includes('the IT has not given the tool « Documents RH » to any team yet'),
            JSON.stringify(result)
        );
        assert.equal(deployed.size, 0);
    });

    it('refuses an agent whose tool still misses a value the IT has to enter, naming the tool', async () => {
        const { publish, deployed } = platform({ definition: WITH_LEAVE_BALANCES });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(result.status === 'refused' && result.reason.includes('the access of the tool « Leave balances » is missing'), JSON.stringify(result));
        assert.equal(deployed.size, 0);
    });

    it('remembers the company tools the agent was published with, by name and title', async () => {
        const { publish, recorded } = platform({ definition: WITH_LEAVE_BALANCES, entered: { 'leave-balances': ['PAYROLL_KEY_RO'] } });
        await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.deepEqual(recorded.get('support-rh'), [{ name: 'leave-balances', title: 'Leave balances' }]);
    });

    it('remembers nothing of an agent that did not start', async () => {
        const { publish, recorded } = platform({ neverAnswers: true });
        await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.equal(recorded.size, 0);
    });

    it('withdraws the agent and refuses the publication when its company tools cannot be kept', async () => {
        const { publish, deployed } = platform({ recordsFail: true });
        const result = await publish.execute({ name: 'support-rh', creatorTeams: HR });
        assert.ok(
            result.status === 'refused' && result.reason.includes("l'agent a été retiré") && result.reason.includes('Connection terminated'),
            JSON.stringify(result)
        );
        assert.equal(deployed.size, 0);
    });

    it('records nothing, and leaves the agent to whoever acts on it now, when the lock is lost while it starts', async () => {
        // Checked before the deployment, then after it.
        const { publish, recorded, deployed } = platform({ lock: lockLostAtCheck(2) });
        await assert.rejects(publish.execute({ name: 'support-rh', creatorTeams: HR }), /lock lost/);
        assert.equal(recorded.size, 0);
        assert.ok(deployed.has('support-rh'));
    });

    it('publishes an agent once the IT entered the access of its tool', async () => {
        const { publish, deployed } = platform({ definition: WITH_LEAVE_BALANCES, entered: { 'leave-balances': ['PAYROLL_KEY_RO'] } });
        assert.equal((await publish.execute({ name: 'support-rh', creatorTeams: HR })).status, 'published');
        assert.deepEqual(deployed.get('support-rh')?.tools, ['leave-balances']);
    });
});
