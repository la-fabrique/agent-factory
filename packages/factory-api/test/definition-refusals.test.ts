import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findDefinitionRefusals } from '../src/modules/definitions/index.ts';
import type { Json } from '../src/shared/json.ts';

const HAIKU = { provider: 'anthropic', model: 'claude-haiku-5-5' };

describe('what a definition may not reach', () => {
    it('refuses an LLM address or key name in a model, even if no agent names it', () => {
        assert.deepEqual(
            findDefinitionRefusals({ agents: { root: {} }, models: { haiku: { ...HAIKU, base_url: 'https://example.com', token_key: 'OTHER' } } }),
            [
                'section models « haiku »: the access to the LLM only comes from the IT, remove base_url',
                'section models « haiku »: the access to the LLM only comes from the IT, remove token_key'
            ]
        );
    });

    it('refuses an LLM address or key name in a provider', () => {
        for (const field of ['base_url', 'token_key'])
            assert.deepEqual(findDefinitionRefusals({ providers: { anthropic: { [field]: 'x' } } }), [
                `section providers « anthropic »: the access to the LLM only comes from the IT, remove ${field}`
            ]);
    });

    it('refuses the remote skills of an agent and of the root section, naming where they are', () => {
        const definition: Json = {
            agents: { root: { skills: ['local', 'http://example.com/skills'] } },
            skills: { shared: ['https://example.com/skills'] }
        };
        const [ofAgent, ofSection, ...others] = findDefinitionRefusals(definition);
        assert.match(ofAgent ?? '', /^agent « root »: the skills of « http:\/\/example\.com\/skills »/);
        assert.match(ofSection ?? '', /^section skills « shared »: the skills of « https:\/\/example\.com\/skills »/);
        assert.deepEqual(others, []);
    });

    it('accepts a plain model and the skills written in the definition', () => {
        const inline = { name: 'leave', description: 'Leave rules', instructions: 'See https://example.com' };
        const definitions: Json[] = [
            { agents: { root: { model: 'haiku', skills: [inline, 'local', 'leave'] } }, models: { haiku: HAIKU } },
            { agents: { root: { skills: true } }, skills: { shared: [inline], none: false } }
        ];
        for (const definition of definitions) assert.deepEqual(findDefinitionRefusals(definition), [], JSON.stringify(definition));
    });

    it('finds nothing to refuse in what is not a definition', () => {
        const definitions: Json[] = [null, 'text', {}, { agents: null, models: null, providers: ['text'], skills: 'text' }, { models: { haiku: null } }];
        for (const definition of definitions) assert.deepEqual(findDefinitionRefusals(definition), [], JSON.stringify(definition));
    });
});
