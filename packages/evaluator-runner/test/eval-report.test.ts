import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resultsOf } from '../src/modules/evaluations/adapters/eval-report.ts';

describe("Docker Agent's eval report", () => {
    it('gives each case its result, with the judge’s reason for a failed one', () => {
        const report = JSON.stringify({
            sessions: [
                { input_id: 'leave', eval_result: { passed: true, checks: { relevance: { results: [{ criterion: 'c', passed: true, reason: 'ok' }] } } } },
                {
                    input_id: 'rtt',
                    eval_result: {
                        passed: false,
                        failures: ['relevance: c'],
                        checks: { relevance: { results: [{ criterion: 'c', passed: false, reason: 'No RTT figure' }] } }
                    }
                },
                { input_id: 'crash', eval_result: { passed: false, error: 'container exited with code 1' } }
            ]
        });
        assert.deepEqual(resultsOf(report), [
            { id: 'leave', passed: true },
            { id: 'rtt', passed: false, reason: 'No RTT figure' },
            { id: 'crash', passed: false, reason: 'container exited with code 1' }
        ]);
    });
});
