import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { RegistryCompanyTools } from '../src/modules/catalog/adapters/registry-company-tools.ts';
import { access, REGISTRY_TOKEN } from './agent-registry-access.ts';

const LEAVE_TOOLSET = { type: 'mcp', remote: { url: 'http://payroll.internal/mcp', headers: { Authorization: 'Bearer ${env.PAYROLL_KEY_RO}' } } };

const companyTool = (name: string, spec: Record<string, unknown>, metadata: Record<string, unknown> = {}) => ({
    apiVersion: 'ar.dev/v1alpha1',
    kind: 'CompanyTool',
    metadata: { name, tag: 'latest', ...metadata },
    spec
});

// The shape of agentregistry's GET /v0/companytools, in two pages.
const PAGES: Record<string, unknown> = {
    '': {
        items: [
            companyTool(
                'leave-balances',
                { title: 'Leave balances', description: 'Reads the leave balances', toolset: LEAVE_TOOLSET },
                { annotations: { 'la-fabrique.github.io/groups': 'human-resources, payroll-managers' } }
            ),
            companyTool(
                'payroll-data',
                { description: 'Reads the payroll', toolset: { type: 'mcp' } },
                { labels: { 'la-fabrique.github.io/tool-state': 'being-built' } }
            )
        ],
        nextCursor: 'p2'
    },
    p2: {
        items: [
            companyTool('requested', { description: 'Not prepared yet' }),
            companyTool('calendar', { description: 'Team calendar', toolset: { type: 'mcp' } }),
            companyTool('planning', { title: '', toolset: { type: 'mcp' } }, { annotations: { 'la-fabrique.github.io/groups': 'it, ,' } }),
            'unreadable',
            { metadata: null, spec: { toolset: { type: 'mcp' } } },
            { metadata: { name: 3 }, spec: { toolset: { type: 'mcp' } } },
            { metadata: { name: 'without-spec' }, spec: null }
        ],
        nextCursor: ''
    }
};

describe('company tools read in the agent registry', () => {
    let registry: Server;
    let status = 200;
    let unreadable: unknown;
    let apiUrl: URL;

    before(async () => {
        registry = createServer((request, response) => {
            if (request.headers.authorization !== `Bearer ${REGISTRY_TOKEN}`) {
                response.writeHead(401).end();
                return;
            }
            const url = new URL(request.url ?? '/', 'http://registry');
            const page =
                url.pathname === '/v0/companytools' && url.searchParams.get('latestOnly') === 'true' ? PAGES[url.searchParams.get('cursor') ?? ''] : undefined;
            response.writeHead(page === undefined ? 404 : status, { 'content-type': 'application/json' });
            response.end(JSON.stringify(status === 200 ? (unreadable ?? page) : { title: 'Service Unavailable' }));
        });
        await new Promise<void>(resolve => registry.listen(0, '127.0.0.1', resolve));
        apiUrl = new URL(`http://127.0.0.1:${(registry.address() as AddressInfo).port}`);
    });
    after(() => registry.close());

    it('gives on every page each prepared tool with its teams, leaving out the requested ones and those without a toolset', async () => {
        status = 200;
        assert.deepEqual(await new RegistryCompanyTools(access(apiUrl)).list(), [
            {
                name: 'leave-balances',
                title: 'Leave balances',
                description: 'Reads the leave balances',
                toolset: LEAVE_TOOLSET,
                teams: ['human-resources', 'payroll-managers']
            },
            { name: 'calendar', title: 'calendar', description: 'Team calendar', toolset: { type: 'mcp' }, teams: [] },
            { name: 'planning', title: 'planning', description: '', toolset: { type: 'mcp' }, teams: ['it'] }
        ]);
    });

    it('names on every page each tool the registry holds, requested or without a toolset included', async () => {
        status = 200;
        assert.deepEqual(
            await new RegistryCompanyTools(access(apiUrl)).names(),
            new Set(['leave-balances', 'payroll-data', 'requested', 'calendar', 'planning', 'without-spec'])
        );
    });

    it('fails on an answer without a list, rather than showing no tool', async () => {
        for (unreadable of [{}, []]) await assert.rejects(new RegistryCompanyTools(access(apiUrl)).list(), /unreadable response/);
        unreadable = undefined;
    });

    it('fails without calling the registry when its token cannot be obtained', async () => {
        const refused = {
            url: apiUrl,
            token: () => Promise.reject(new Error('Keycloak injoignable'))
        };
        await assert.rejects(new RegistryCompanyTools(refused).list(), /Keycloak injoignable/);
    });

    it('fails when the registry does not answer the list', async () => {
        status = 503;
        await assert.rejects(new RegistryCompanyTools(access(apiUrl)).list(), /agent registry unavailable \(HTTP 503\)/);
    });

    it('fails when the registry cannot be reached', async () => {
        await assert.rejects(new RegistryCompanyTools(access(new URL('http://127.0.0.1:1'))).list(), /agent registry unreachable/);
    });
});
