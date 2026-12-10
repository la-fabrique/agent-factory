import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { RegistryMcpServers } from '../src/modules/catalog/adapters/registry-mcp-servers.ts';
import { access, REGISTRY_TOKEN } from './agent-registry-access.ts';

const mcpServer = (name: string, spec: Record<string, unknown>) => ({
    apiVersion: 'ar.dev/v1alpha1',
    kind: 'MCPServer',
    metadata: { name, tag: 'latest' },
    spec
});

// Forme de GET /v0/mcpservers d'agentregistry, en deux pages.
const PAGES: Record<string, unknown> = {
    '': {
        items: [
            mcpServer('rh-documents', {
                title: 'Documents RH',
                description: 'Les accords RH',
                remote: { type: 'streamable-http', url: 'http://rh-documents.internal/mcp' }
            }),
            mcpServer('legacy', { remote: { type: 'sse', url: 'http://legacy.internal/sse' } }),
            {
                ...mcpServer('donnees-paie', { remote: { type: 'streamable-http', url: 'http://donnees-paie.internal/mcp' } }),
                metadata: { name: 'donnees-paie', labels: { 'la-fabrique.github.io/tool-state': 'being-built' } }
            }
        ],
        nextCursor: 'p2'
    },
    p2: {
        items: [mcpServer('calendrier', { remote: { type: 'streamable-http', url: 'http://calendrier.internal/mcp' } }), mcpServer('bundled', { source: {} })]
    }
};

describe('catalogue des serveurs MCP validés lu dans le registre d’agents', () => {
    let registry: Server;
    let status = 200;
    let apiUrl: URL;

    before(async () => {
        registry = createServer((request, response) => {
            if (request.headers.authorization !== `Bearer ${REGISTRY_TOKEN}`) {
                response.writeHead(401).end();
                return;
            }
            const url = new URL(request.url ?? '/', 'http://registry');
            const page =
                url.pathname === '/v0/mcpservers' && url.searchParams.get('latestOnly') === 'true' ? PAGES[url.searchParams.get('cursor') ?? ''] : undefined;
            response.writeHead(page === undefined ? 404 : status, { 'content-type': 'application/json' });
            response.end(JSON.stringify(status === 200 ? page : { title: 'Service Unavailable' }));
        });
        await new Promise<void>(resolve => registry.listen(0, '127.0.0.1', resolve));
        apiUrl = new URL(`http://127.0.0.1:${(registry.address() as AddressInfo).port}`);
    });
    after(() => registry.close());

    it('rend sur toutes les pages chaque serveur distant en HTTP streamable, avec son titre et sa description, sauf un outil encore demandé', async () => {
        status = 200;
        assert.deepEqual(await new RegistryMcpServers(access(apiUrl)).list(), [
            { name: 'rh-documents', title: 'Documents RH', description: 'Les accords RH', url: 'http://rh-documents.internal/mcp' },
            { name: 'calendrier', url: 'http://calendrier.internal/mcp' }
        ]);
    });

    it('échoue quand le jeton du registre ne peut être obtenu, sans appeler le registre', async () => {
        const refused = {
            url: apiUrl,
            token: () => Promise.reject(new Error('Keycloak injoignable'))
        };
        await assert.rejects(new RegistryMcpServers(refused).list(), /Keycloak injoignable/);
    });

    it('échoue quand le registre ne répond pas la liste', async () => {
        status = 503;
        await assert.rejects(new RegistryMcpServers(access(apiUrl)).list(), /registre d'agents indisponible \(HTTP 503\)/);
    });

    it('échoue quand le registre est injoignable', async () => {
        await assert.rejects(new RegistryMcpServers(access(new URL('http://127.0.0.1:1'))).list(), /registre d'agents injoignable/);
    });
});
