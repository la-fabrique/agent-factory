import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBackupHandlers } from '../src/api/rest/index.ts';
import type { FolderContent, FolderToRead, GitHost } from '../src/modules/backups/application/ports.ts';
import { BackUpAgent, type BackupRepository, ConfigureBackupRepositories, LoadAgent, RepositoryFailure } from '../src/modules/backups/index.ts';
import type { CompanyTool } from '../src/modules/catalog/index.ts';
import { YamlDefinitionParser } from '../src/modules/definitions/adapters/yaml-definition-parser.ts';
import { CheckAgentDefinition } from '../src/modules/definitions/index.ts';
import { AgentWorkspaces } from '../src/modules/workspaces/index.ts';
import { bearerOf, callRoute } from './call-route.ts';
import { inMemoryStorage } from './in-memory-storage.ts';

const PAYROLL = 'http://payroll.dev.internal/mcp';
const PAYROLL_TOOL: CompanyTool = {
    name: 'payroll-data',
    title: 'Payroll data',
    description: 'Reads the payroll',
    toolset: { type: 'mcp', remote: { url: PAYROLL } },
    teams: ['payroll-managers']
};
const DEFINITION = 'agents:\n  root:\n    model: haiku\n';
const PAYROLL_DEFINITION = `${DEFINITION}    toolsets:\n      - type: mcp\n        remote: { url: ${PAYROLL} }\n`;
const MAX_BYTES = 1024 * 1024;
const HR_AGENTS: BackupRepository = { name: 'hr-agents', host: 'github', address: 'https://github.com/acme/hr-agents' };
const paul = { authorization: bearerOf({ preferred_username: 'paul', groups: ['/human-resources'], realm_access: { roles: ['agent-editor'] } }) };

const definition = ['support-rh.yaml', DEFINITION] as const;
const need = ['need.md', 'Congés'] as const;
const read = (files: (readonly [string, string])[], leftOut: string[] = []): FolderContent => ({ status: 'read', files: new Map(files), leftOut });

type Setup = { configured?: BackupRepository[]; content?: FolderContent | Error };

function setUp({ configured = [HR_AGENTS], content = read([need, definition]) }: Setup = {}) {
    const storage = inMemoryStorage();
    const workspaces = new AgentWorkspaces(storage);
    const dryRuns: string[] = [];
    const asked: { access: string; folder: FolderToRead }[] = [];
    const host = {
        readFolder: async ({ access }, folder) => {
            asked.push({ access, folder });
            if (content instanceof Error) throw content;
            return content;
        }
    } as GitHost;
    const repositories = {
        list: async () => configured,
        find: async (name: string) => configured.find(repository => repository.name === name),
        save: async () => undefined,
        remove: async () => false
    };
    const access = { of: async () => 's3cret' };
    const loadAgent = new LoadAgent({
        repositories,
        access,
        hosts: { github: host },
        check: new CheckAgentDefinition({
            catalog: { list: async () => [PAYROLL_TOOL] },
            parser: new YamlDefinitionParser(),
            loader: {
                load: async yaml => {
                    dryRuns.push(yaml);
                    return { ok: true, value: undefined };
                }
            }
        }),
        agents: { create: (name, files) => workspaces.createWith(name, files) }
    });
    const backUpAgent = new BackUpAgent({
        repositories,
        access,
        hosts: { github: host },
        workspaces: { filesOf: async () => undefined },
        definitions: { declaresAgents: () => false }
    });
    const handlers = createBackupHandlers({ backUpAgent, loadAgent, configureBackupRepositories: new ConfigureBackupRepositories(repositories) });
    const load = (body: object) => callRoute(handlers, '/api/agent-loadings', { method: 'POST', headers: paul, body: JSON.stringify(body) });
    /** The reason of a loading that must be refused, keep nothing and never reach Docker Agent. */
    const reasonOf = async (folder = 'support-rh', status = 409): Promise<string> => {
        const answer = await load({ repository: 'hr-agents', folder });
        assert.equal(answer.status, status, JSON.stringify(answer.body));
        assert.deepEqual(await storage.names(), []);
        assert.deepEqual(dryRuns, []);
        return String(answer.body.error);
    };
    return { storage, asked, load, reasonOf };
}

describe('loading an agent from a repository', () => {
    it('keeps the text files unchanged under their path, and tells which files are left out', async () => {
        const script = ['.agents/skills/leave/run.sh', 'echo\r\n'] as const;
        const { storage, asked, load } = setUp({ content: read([need, definition, script], ['logo.png']) });
        const { status, body } = await load({ repository: 'hr-agents', folder: 'agents/hr/support-rh/' });
        assert.deepEqual([status, body], [201, { status: 'loaded', name: 'support-rh', leftOut: ['logo.png'] }]);
        assert.deepEqual([...(storage.workspaces.get('support-rh') ?? [])], [need, definition, script]);
        assert.deepEqual(asked, [{ access: 's3cret', folder: { folder: 'agents/hr/support-rh', branch: undefined, maxBytes: MAX_BYTES } }]);
    });

    it('reads the branch Paul chose, and the default one for a branch left empty', async () => {
        const { asked, load } = setUp();
        await load({ repository: 'hr-agents', folder: 'support-rh', branch: ' rtt ' });
        await load({ repository: 'hr-agents', folder: 'support-rh', branch: ' ' });
        assert.deepEqual(
            asked.map(({ folder }) => folder.branch),
            ['rtt', undefined]
        );
    });

    it('refuses a folder outside the repository, or whose name cannot name an agent, before reading anything', async () => {
        const { asked, reasonOf } = setUp();
        assert.match(await reasonOf('../support-rh'), /n'est pas un dossier du dépôt/);
        assert.match(await reasonOf(''), /indiquez un dossier/);
        assert.match(await reasonOf('agents/Support RH'), /nom d'agent invalide « Support RH »/);
        assert.deepEqual(asked, []);
    });

    it('refuses what is not the name of a branch, such as a path out of the repository, before reading anything', async () => {
        const { asked, load } = setUp();
        for (const branch of [
            '../../../other/repo/git/ref/heads/main',
            'a/../b',
            '.',
            'a//b',
            '/main',
            'main/',
            '.hidden',
            'a/.b',
            'a b',
            'a..b',
            'x.lock',
            'a\\b',
            'a\nb',
            'a?b'
        ]) {
            const answer = await load({ repository: 'hr-agents', folder: 'support-rh', branch });
            assert.deepEqual([answer.status, answer.body.error], [409, `« ${branch} » n'est pas un nom de branche`]);
        }
        assert.equal(asked.length, 0);
        const named = ['main', 'feature/rtt-2026', 'release-1.2', 'élan'];
        for (const branch of named) await load({ repository: 'hr-agents', folder: 'support-rh', branch });
        assert.deepEqual(
            asked.map(({ folder }) => folder.branch),
            named
        );
    });

    it('refuses a repository nobody configured', async () => {
        const answer = await setUp().load({ repository: 'paul-agents', folder: 'support-rh' });
        assert.deepEqual([answer.status, answer.body.error], [409, "le dépôt « paul-agents » n'est pas configuré pour les sauvegardes"]);
        assert.match(await setUp({ configured: [] }).reasonOf(), /aucun dépôt de sauvegarde n'est configuré/);
    });

    it('tells which branch or folder the repository does not have', async () => {
        assert.match(await setUp({ content: { status: 'no-branch', branch: 'rtt' } }).reasonOf(), /n'a pas de branche « rtt »/);
        assert.match(await setUp({ content: { status: 'no-folder', branch: 'main' } }).reasonOf(), /n'a pas de dossier « support-rh » sur la branche « main »/);
    });

    it('refuses an agent without a definition named after its folder', async () => {
        assert.match(await setUp({ content: read([need, ['agent.yaml', DEFINITION]]) }).reasonOf(), /« support-rh\.yaml » manque/);
    });

    it('refuses a definition that uses a tool of another team', async () => {
        const { storage, load } = setUp({ content: read([need, ['support-rh.yaml', PAYROLL_DEFINITION]]) });
        const answer = await load({ repository: 'hr-agents', folder: 'support-rh' });
        assert.equal(answer.status, 409);
        assert.match(String(answer.body.error), /your team may not use the tool « Payroll data »/);
        assert.deepEqual(await storage.names(), []);
    });

    it('counts the bytes of all the files: 1 MB is loaded, one byte more is refused', async () => {
        const left = MAX_BYTES - Buffer.byteLength(DEFINITION);
        const filled = (bytes: number) => read([definition, ['accent.md', 'é'], ['rest.md', 'x'.repeat(bytes - 2)]]);
        assert.equal((await setUp({ content: filled(left) }).load({ repository: 'hr-agents', folder: 'support-rh' })).status, 201);
        assert.match(await setUp({ content: filled(left + 1) }).reasonOf(), /1 Mo au plus/);
        assert.match(await setUp({ content: { status: 'too-large' } }).reasonOf(), /« support-rh » est trop gros : 1 Mo au plus/);
    });

    it('never replaces an agent of the factory', async () => {
        const { storage, load } = setUp();
        await storage.create('support-rh', new Map([['need.md', 'RTT']]));
        const answer = await load({ repository: 'hr-agents', folder: 'support-rh' });
        assert.equal(answer.status, 409);
        assert.match(String(answer.body.error), /« support-rh » est déjà pris/);
        assert.deepEqual([...(storage.workspaces.get('support-rh') ?? [])], [['need.md', 'RTT']]);
    });

    it('tells Paul why the repository could not be read, and nothing else of a failure', async () => {
        assert.equal(await setUp({ content: new RepositoryFailure('le dépôt ne répond pas') }).reasonOf('support-rh', 503), 'le dépôt ne répond pas');
        assert.equal(await setUp({ content: new Error('ECONNRESET s3cret') }).reasonOf('support-rh', 503), 'le chargement est indisponible pour le moment');
    });

    it('asks for a repository and a folder', async () => {
        for (const body of [{}, { repository: 'hr-agents' }, { folder: 'support-rh' }, { repository: 'hr-agents', folder: 'support-rh', branch: 1 }])
            assert.equal((await setUp().load(body)).status, 400);
    });
});
