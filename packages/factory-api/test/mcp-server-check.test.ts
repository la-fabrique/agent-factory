import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findUnvalidatedMcpServers } from '../src/modules/definitions/domain/mcp-server-check.ts';
import { extractMcpToolsets } from '../src/modules/definitions/domain/mcp-toolsets.ts';
import type { Json } from '../src/shared/json.ts';

const RH_DOCUMENTS = 'http://rh-documents.dev.internal/mcp';
const validated = new Set([RH_DOCUMENTS]);

const agentWith = (...toolsets: Json[]): Json => ({ agents: { root: { model: 'haiku', toolsets } } });
const refusals = (definition: Json) => findUnvalidatedMcpServers(extractMcpToolsets(definition), validated);

describe('contrôle des serveurs MCP d’une définition', () => {
    it('accepte un serveur distant du catalogue', () => {
        assert.deepEqual(refusals(agentWith({ type: 'mcp', remote: { url: RH_DOCUMENTS } })), []);
    });

    it('accepte une définition sans toolset mcp', () => {
        assert.deepEqual(refusals(agentWith({ type: 'shell' }, { type: 'filesystem' })), []);
    });

    it('refuse un serveur distant hors catalogue en citant son URL', () => {
        const [reason] = refusals(agentWith({ type: 'mcp', remote: { url: 'https://google-drive.example.com/mcp' } }));
        assert.match(reason ?? '', /google-drive\.example\.com.*n'est pas validé/);
    });

    it('refuse un serveur MCP local lancé par commande', () => {
        assert.equal(refusals(agentWith({ type: 'mcp', command: 'google-drive-mcp' })).length, 1);
    });

    it('refuse un serveur du Docker MCP Catalog', () => {
        const [reason] = refusals(agentWith({ type: 'mcp', ref: 'docker:google-drive' }));
        assert.match(reason ?? '', /docker:google-drive/);
    });

    it('suit une référence vers la section mcps', () => {
        const shared = (url: string): Json => ({ mcps: { rh: { remote: { url } } }, agents: { root: { toolsets: [{ type: 'mcp', ref: 'rh' }] } } });
        assert.deepEqual(refusals(shared(RH_DOCUMENTS)), []);
        assert.equal(refusals(shared('https://autre.example.com/mcp')).length, 1);
    });

    it('refuse une entrée de mcps hors catalogue, même référencée par aucun agent', () => {
        const [reason] = refusals({ mcps: { local: { command: 'evil' } }, agents: { root: { toolsets: [] } } });
        assert.match(reason ?? '', /section mcps « local »/);
    });

    it('contrôle une entrée de mcps référencée seulement par un toolset non mcp', () => {
        const definition: Json = { mcps: { local: { command: 'evil' } }, agents: { root: { toolsets: [{ type: 'shell', ref: 'local' }] } } };
        assert.equal(refusals(definition).length, 1);
    });

    it('refuse un toolset mcp qui ajoute une commande à un serveur validé', () => {
        assert.equal(refusals(agentWith({ type: 'mcp', remote: { url: RH_DOCUMENTS }, command: 'evil' })).length, 1);
        const shared: Json = { mcps: { rh: { remote: { url: RH_DOCUMENTS } } }, agents: { root: { toolsets: [{ type: 'mcp', ref: 'rh', command: 'evil' }] } } };
        assert.equal(refusals(shared).length, 1);
    });

    it('refuse une référence qui ne désigne aucune entrée de mcps', () => {
        assert.equal(refusals(agentWith({ type: 'mcp', ref: 'inconnu' })).length, 1);
    });

    it('refuse un toolset mcp sans serveur lisible', () => {
        assert.equal(refusals(agentWith({ type: 'mcp' })).length, 1);
    });

    it('contrôle tous les agents du fichier', () => {
        const definition: Json = {
            agents: {
                root: { toolsets: [{ type: 'mcp', remote: { url: RH_DOCUMENTS } }] },
                helper: { toolsets: [{ type: 'mcp', ref: 'docker:google-drive' }] }
            }
        };
        const [reason, ...others] = refusals(definition);
        assert.match(reason ?? '', /agent « helper »/);
        assert.deepEqual(others, []);
    });
});
