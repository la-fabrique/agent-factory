import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CompanyTool } from '../src/modules/catalog/index.ts';
import { YamlDefinitionParser } from '../src/modules/definitions/adapters/yaml-definition-parser.ts';
import { CheckAgentDefinition, LoadAgent } from '../src/modules/definitions/index.ts';
import { AgentWorkspaces } from '../src/modules/workspaces/index.ts';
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
const MAX_BYTES = 100 * 1024;

const definition = { path: 'support-rh.yaml', content: DEFINITION };
const need = { path: 'need.md', content: 'Congés' };

function setUp() {
    const storage = inMemoryStorage();
    const workspaces = new AgentWorkspaces(storage);
    const dryRuns: string[] = [];
    const load = new LoadAgent({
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
        store: { create: (name, files) => workspaces.createWith(name, files) }
    });
    const execute = (files: { path: string; content: string }[], name = 'support-rh') => load.execute({ name, files, creatorTeams: ['human-resources'] });
    /** The reason of a loading that must be refused, keep nothing and never reach Docker Agent. */
    const reasonOf = async (files: { path: string; content: string }[], name?: string): Promise<string> => {
        const result = await execute(files, name);
        assert.ok(result.status === 'refused', JSON.stringify(result));
        assert.deepEqual(await storage.names(), []);
        assert.deepEqual(dryRuns, []);
        return result.reasons.join('\n');
    };
    return { storage, execute, reasonOf };
}

describe('loading a whole agent', () => {
    it('keeps all its files unchanged, under their path in the workspace', async () => {
        const { storage, execute } = setUp();
        const script = { path: './.agents/skills/leave/run.sh', content: 'echo' };
        assert.deepEqual(await execute([need, definition, script]), { status: 'loaded', name: 'support-rh' });
        assert.deepEqual(
            [...(storage.workspaces.get('support-rh') ?? [])],
            [
                ['need.md', 'Congés'],
                ['support-rh.yaml', DEFINITION],
                ['.agents/skills/leave/run.sh', 'echo']
            ]
        );
    });

    it('refuses a name that is not an agent name instead of making it readable', async () => {
        assert.match(await setUp().reasonOf([definition], 'Support RH'), /nom d'agent invalide « Support RH »/);
    });

    it('refuses an agent without a definition named after it', async () => {
        assert.match(await setUp().reasonOf([need, { path: 'agent.yaml', content: DEFINITION }]), /« support-rh\.yaml » manque/);
    });

    it('refuses a definition that uses a tool of another team', async () => {
        assert.match(await setUp().reasonOf([need, { ...definition, content: PAYROLL_DEFINITION }]), /your team may not use the tool « Payroll data »/);
    });

    it('refuses the whole agent for one file outside the workspace', async () => {
        assert.match(await setUp().reasonOf([definition, { path: '../other-agent/need.md', content: '' }]), /hors du workspace/);
    });

    it('refuses two files under one path, however it is written', async () => {
        assert.match(await setUp().reasonOf([definition, need, { path: './need.md', content: 'other' }]), /« need\.md » est donné deux fois/);
    });

    it('refuses a file under the name of another one, whatever their order', async () => {
        const [file, inside] = [
            { path: 'docs', content: '' },
            { path: 'docs/a/leave.md', content: '' }
        ];
        for (const files of [
            [file, inside],
            [inside, file]
        ])
            assert.match(await setUp().reasonOf([definition, ...files]), /à la fois un fichier et un dossier/);
    });

    it('counts the bytes of all the files: 100 KB is loaded, one byte more is refused', async () => {
        const left = MAX_BYTES - Buffer.byteLength(DEFINITION);
        const filled = (bytes: number) => [definition, { path: 'accent.md', content: 'é' }, { path: 'rest.md', content: 'x'.repeat(bytes - 2) }];
        assert.equal((await setUp().execute(filled(left))).status, 'loaded');
        assert.match(await setUp().reasonOf(filled(left + 1)), /100 Ko au plus/);
    });

    it('never replaces an agent of the factory', async () => {
        const { storage, execute } = setUp();
        await storage.create('support-rh', new Map([['need.md', 'RTT']]));
        const result = await execute([need, definition]);
        assert.ok(result.status === 'refused' && result.reasons[0]?.includes('« support-rh » est déjà pris'), JSON.stringify(result));
        assert.deepEqual([...(storage.workspaces.get('support-rh') ?? [])], [['need.md', 'RTT']]);
    });
});
