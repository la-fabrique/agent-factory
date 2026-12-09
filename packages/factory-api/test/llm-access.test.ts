import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { llmAccessOf } from '../src/modules/publication/domain/llm-access.ts';

describe('modèles et fournisseurs d’une définition', () => {
    it('résout un alias de models vers le nom du modèle que reçoit le LLM', () => {
        const definition = {
            agents: { root: { model: 'haiku' }, helper: { model: 'anthropic/claude-sonnet-5-5' } },
            models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } }
        };
        assert.deepEqual(llmAccessOf(definition), { ok: true, access: { providers: ['anthropic'], models: ['claude-haiku-5-5', 'claude-sonnet-5-5'] } });
    });

    it('refuse un modèle ni décrit, ni de la forme fournisseur/modèle', () => {
        const outcome = llmAccessOf({ agents: { root: { model: 'auto' } } });
        assert.ok(!outcome.ok && outcome.reason.includes('« auto »'));
    });

    it('refuse un agent sans modèle', () => {
        const outcome = llmAccessOf({ agents: { root: { instruction: 'Bonjour' } } });
        assert.ok(!outcome.ok && outcome.reason.includes('ne nomme pas de modèle'));
    });
});
