import assert from 'node:assert/strict';
import { Given } from '@cucumber/cucumber';
import { addExample } from './clients/evaluator.ts';
import { imposeReplies } from './clients/llm.ts';
import { forgetPayrollCalls } from './clients/payroll.ts';
import { draftLeaveAgent, LEAVE_AGENT } from './team-tools.steps.ts';
import type { ScenarioWorld } from './world.ts';

// An evaluation needs an example: the agent under evaluation answers it by calling the payroll software, which a real
// LLM cannot be made to do, hence the skip.
Given('the leave agent is a draft and uses the tool {quoted}', async function (this: ScenarioWorld, title: string) {
    if ((await imposeReplies('evaluate-the-leave-balance')) === 'skipped') return 'skipped';
    await draftLeaveAgent(title);
    const example = await addExample(LEAVE_AGENT, 'Quel est mon solde de congés ?', 'jours');
    assert.equal(example.content.status, 'recorded', example.text);
    await forgetPayrollCalls();
    this.evaluatedAgent = LEAVE_AGENT;
    return undefined;
});
