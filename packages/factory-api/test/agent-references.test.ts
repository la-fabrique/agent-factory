import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findExternalAgentReferences } from '../src/modules/definitions/domain/agent-references.ts';
import type { Json } from '../src/shared/json.ts';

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

    it('refuses to force a handoff to an agent outside the definition', () => {
        const [reason] = findExternalAgentReferences({ agents: { root: { force_handoff: 'example/agent' } } });
        assert.match(reason ?? '', /agent « root ».*example\/agent/);
        assert.equal(findExternalAgentReferences({ agents: { root: { force_handoff: ['helper'] }, helper: {} } }).length, 1);
    });

    it('accepts a forced handoff to an agent of the definition, or to none', () => {
        assert.deepEqual(findExternalAgentReferences({ agents: { root: { force_handoff: 'helper' }, helper: { force_handoff: null } } }), []);
    });

    it('refuses a reference that is not a name, even when it reads as one', () => {
        assert.equal(findExternalAgentReferences({ agents: { root: { sub_agents: [['helper']] }, helper: {} } }).length, 1);
    });

    it('finds no reference in what is not a definition', () => {
        const unreadable: Json[] = [null, {}, { agents: null }, { agents: { root: null } }];
        for (const definition of unreadable) assert.deepEqual(findExternalAgentReferences(definition), []);
    });
});
