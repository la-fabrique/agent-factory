import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { llmAccessOf } from '../src/modules/publication/domain/llm-access.ts';
import type { Json } from '../src/shared/json.ts';

describe('modèles et fournisseurs d’une définition', () => {
    it('résout un alias de models vers le nom du modèle que reçoit le LLM', () => {
        const definition = {
            agents: { root: { model: 'haiku' }, helper: { model: 'anthropic/claude-sonnet-5-5' } },
            models: { haiku: { provider: 'anthropic', model: 'claude-haiku-5-5' } }
        };
        assert.deepEqual(llmAccessOf(definition), { ok: true, access: { provider: 'anthropic', models: ['claude-haiku-5-5', 'claude-sonnet-5-5'] } });
    });

    it('refuse un modèle ni décrit, ni de la forme fournisseur/modèle', () => {
        const outcome = llmAccessOf({ agents: { root: { model: 'auto' } } });
        assert.ok(!outcome.ok && outcome.reason.includes('« auto »'));
    });

    it('refuse un agent sans modèle', () => {
        const outcome = llmAccessOf({ agents: { root: { instruction: 'Bonjour' } } });
        assert.ok(!outcome.ok && outcome.reason.includes('ne nomme pas de modèle'));
    });

    it('gives once a model that several agents use', () => {
        const model = 'anthropic/claude-haiku-5-5';
        assert.deepEqual(llmAccessOf({ agents: { root: { model }, helper: { model } } }), {
            ok: true,
            access: { provider: 'anthropic', models: ['claude-haiku-5-5'] }
        });
    });

    it('reads a provider and a model of one character each, never an empty one', () => {
        const reasonOf = (model: string) => {
            const outcome = llmAccessOf({ agents: { root: { model } } });
            return outcome.ok ? 'served' : outcome.reason;
        };
        assert.match(reasonOf('p/m'), /« p » non pris en charge/);
        for (const model of ['/m', 'anthropic/']) assert.match(reasonOf(model), /ni décrit dans models/, model);
        assert.match(reasonOf(''), /ne nomme pas de modèle/);
    });

    it('refuses a model described without a provider or a model name', () => {
        const entries: Json[] = [{ provider: 'anthropic' }, { model: 'claude-haiku-5-5' }, 'claude-haiku-5-5'];
        for (const entry of entries)
            assert.equal(llmAccessOf({ agents: { root: { model: 'haiku' } }, models: { haiku: entry } }).ok, false, JSON.stringify(entry));
    });

    it('refuses what names no model at all', () => {
        const definitions: Json[] = [null, {}, { agents: null }, { agents: {} }, { agents: { root: null } }];
        for (const definition of definitions) assert.equal(llmAccessOf(definition).ok, false, JSON.stringify(definition));
    });
});
