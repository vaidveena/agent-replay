// Run from any directory with Node.js 20+; no dependencies or network calls.
import assert from 'node:assert/strict';
import {createRun, transition, exportTrace} from '../../engine.js';

function execute(maxCalls) {
  let run = createRun('healthy', {maxCalls, maxRetries: 1});
  const execution = [{action: 'create', state: run.state, calls: run.calls}];
  function advance(action = 'step') {
    run = transition(run, action);
    execution.push({action, state: run.state, calls: run.calls});
  }
  advance();
  advance();
  advance();
  assert.equal(run.state, 'awaiting_approval');
  assert.equal(run.calls, 1);
  const paused = run;
  advance();
  assert.equal(run, paused, 'A normal step must leave approval pending.');
  advance('approve');
  assert.equal(run.state, 'write_pending');
  advance();
  assert.equal(run.state, maxCalls === 1 ? 'failed' : 'completed');
  assert.equal(run.calls, maxCalls === 1 ? 1 : 2);
  return {execution, trace: JSON.parse(exportTrace(run))};
}

console.log(JSON.stringify({
  description: 'Deterministic healthy scenario with explicit scripted approval; no external write.',
  successful: execute(3),
  oneCallBudget: execute(1),
}, null, 2));
