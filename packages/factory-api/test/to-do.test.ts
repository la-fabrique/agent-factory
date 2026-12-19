import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toDoOf } from '../src/modules/agents/domain/to-do.ts';
import type { Agent } from '../src/modules/agents/index.ts';

const agent = (name: string, state: Agent['state'], marks: Partial<Agent> = {}): Agent => ({
    name,
    state,
    hasWorkspace: true,
    waitsFor: [],
    blockedBy: [],
    ...marks
});

describe('à faire', () => {
    it('demande de changer un agent bloqué par un outil refusé, sans le dire aussi en attente', () => {
        assert.deepEqual(toDoOf([agent('conges-rh', 'draft', { waitsFor: ['paie', 'badgeuse'], blockedBy: ['paie'] })]), [
            { agent: 'conges-rh', action: 'change', tools: ['paie'] }
        ]);
    });

    it('signale un agent qui attend un outil demandé', () => {
        assert.deepEqual(toDoOf([agent('horaires', 'in-progress', { waitsFor: ['badgeuse'] })]), [
            { agent: 'horaires', action: 'follow', tools: ['badgeuse'] }
        ]);
    });

    it('demande de vérifier un brouillon sur ses exemples, avec sa note s’il en a une', () => {
        const evaluation = { passed: 4, total: 5, outOfDate: false };
        assert.deepEqual(toDoOf([agent('conges-paie', 'draft'), agent('support-it', 'draft', { evaluation })]), [
            { agent: 'conges-paie', action: 'check' },
            { agent: 'support-it', action: 'check', evaluation }
        ]);
    });

    it("demande de vérifier la nouvelle version en brouillon d'un agent publié", () => {
        assert.deepEqual(toDoOf([agent('support-rh', 'published', { newVersion: 'draft' }), agent('conges', 'published', { newVersion: 'ready' })]), [
            { agent: 'support-rh', action: 'check' }
        ]);
    });

    it('ne demande rien pour un agent en cours, prêt ou publié', () => {
        assert.deepEqual(toDoOf([agent('a', 'in-progress'), agent('b', 'ready'), agent('c', 'published')]), []);
    });

    it('met d’abord les agents bloqués, puis ceux qui attendent, puis les brouillons', () => {
        const actions = toDoOf([agent('d', 'draft'), agent('w', 'draft', { waitsFor: ['x'] }), agent('b', 'draft', { waitsFor: ['y'], blockedBy: ['y'] })]).map(
            item => item.agent
        );
        assert.deepEqual(actions, ['b', 'w', 'd']);
    });
});
