import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findExternalAgentReferences } from '../src/modules/definitions/domain/agent-references.ts';

describe('sous-agents d’une définition', () => {
    it('accepte un sous-agent défini dans le même fichier', () => {
        assert.deepEqual(findExternalAgentReferences({ agents: { root: { sub_agents: ['helper'] }, helper: {} } }), []);
    });

    it('refuse un sous-agent tiré d’une image OCI', () => {
        const [reason] = findExternalAgentReferences({ agents: { root: { sub_agents: ['docker.io/someone/agent:latest'] } } });
        assert.match(reason ?? '', /agent « root ».*docker\.io\/someone\/agent:latest/);
    });

    it('refuse un nom hérité du prototype des objets JavaScript', () => {
        assert.equal(findExternalAgentReferences({ agents: { root: { sub_agents: ['constructor'] } } }).length, 1);
    });

    it('refuse un transfert (handoffs) vers un fichier extérieur', () => {
        assert.equal(findExternalAgentReferences({ agents: { root: { handoffs: ['./other.yaml'] } } }).length, 1);
    });
});
