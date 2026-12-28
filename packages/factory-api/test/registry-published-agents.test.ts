import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { RegistryPublishedAgents } from '../src/modules/publication/adapters/registry-published-agents.ts';
import { access } from './agent-registry-access.ts';

const AGENTS: Record<string, unknown> = {
    'support-rh': { metadata: { name: 'support-rh', annotations: { 'la-fabrique.github.io/published-by': 'factory' } } },
    'factory-builder-agent': { metadata: { name: 'factory-builder-agent' } }
};

const deployment = (name: string, ready: boolean) => ({
    spec: { targetRef: { kind: 'Agent', name } },
    status: {
        conditions: [
            { type: 'Scheduled', status: 'True' },
            { type: 'Ready', status: ready ? 'True' : 'False' }
        ]
    }
});

const PAGE_2 = [
    deployment('conges', false),
    deployment('horaires', true),
    { ...deployment('rh-documents', true), spec: { targetRef: { kind: 'McpServer', name: 'rh-documents' } } },
    { ...deployment('nameless', true), spec: { targetRef: { kind: 'Agent' } } },
    { spec: { targetRef: { kind: 'Agent', name: 'without-status' } } }
];

describe('lire les agents publiés dans le registre d’agents', () => {
    let server: Server;
    let published: RegistryPublishedAgents;
    let failing = false;

    before(async () => {
        server = createServer((request, response) => {
            if (failing) return void response.writeHead(503).end();
            const url = new URL(request.url ?? '/', 'http://registry');
            const [, , collection, name] = url.pathname.split('/');
            let answer: [number, unknown?] = [404];
            if (collection === 'agents' && name !== undefined && AGENTS[name] !== undefined) answer = [200, AGENTS[name]];
            if (collection === 'deployments' && url.searchParams.get('cursor') === null)
                answer = [200, { items: [deployment('support-rh', true)], nextCursor: 'page-2' }];
            if (collection === 'deployments' && url.searchParams.get('cursor') === 'page-2') answer = [200, { items: PAGE_2 }];
            response.writeHead(answer[0], { 'content-type': 'application/json' });
            response.end(answer[1] === undefined ? '' : JSON.stringify(answer[1]));
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        published = new RegistryPublishedAgents(access(new URL(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)));
    });
    after(() => server.close());

    it('distingue un agent que la factory a publié d’un agent qu’une autre équipe a déclaré', async () => {
        assert.equal(await published.ownerOf('support-rh'), 'factory');
        assert.equal(await published.ownerOf('factory-builder-agent'), 'other');
        assert.equal(await published.ownerOf('absent'), undefined);
    });

    it('liste comme publiés les seuls agents prêts, sur toutes les pages', async () => {
        assert.deepEqual(await published.listPublished(), [{ name: 'support-rh' }, { name: 'horaires' }]);
    });

    it('fails when the registry refuses to answer or cannot be reached, rather than showing no agent', async () => {
        failing = true;
        await assert.rejects(published.listPublished(), /réponse 503/);
        await assert.rejects(published.ownerOf('support-rh'), /réponse 503/);
        failing = false;
        await assert.rejects(new RegistryPublishedAgents(access(new URL('http://127.0.0.1:1'))).listPublished(), /injoignable/);
    });
});
