# What an agent harness actually does: reproducing Agent Replay

December 28, 2026 · Harness engineering and evals, week 1

What should happen when a workflow gets a valid answer, receives human approval, and still has no budget left to act?

I used that question to start a weekly learning series on harness engineering and evaluations. My starting point is [Agent Replay](../../README.md), a small lab I built to make workflow execution visible. For this post, I reproduced its existing baseline and followed two runs through the engine.

**This is a deterministic simulation.** There is no model, live ticket lookup, or external publication. The proposals and responses are fixtures. That makes the control flow reproducible; it does not measure an LLM's judgment or a production agent's reliability.

## The harness is the code around the decision

In a model-powered agent, the model might propose a tool call. The surrounding application still needs to decide whether the call is allowed, whether its arguments are valid, whether there is budget to execute it, and what to do with the result.

Agent Replay separates those responsibilities into an inspectable state machine. Its scripted proposal is:

```json
{"tool":"lookup_ticket","arguments":{"ticket_id":"DEMO-42"}}
```

The engine accepts only the lookup tool with one argument matching `DEMO-<number>`. A successful fixture returns `{"status":"ready","blockers":0}`. The result contract checks both shape and consistency: a `ready` result with positive blockers would be rejected.

Passing that contract means the result is usable by this simulation. It does not independently establish that a ticket is truly ready.

## Reproducing the baseline

I ran the existing code at commit [`b835107`](https://github.com/vaidveena/agent-replay/tree/b835107d792593626987f6ecafbfa82d6ced8f79) with Node.js **v22.18.0**. No dependencies or API keys were required:

```sh
npm test
npm run eval
```

All **14 tests passed**. These cover approval behavior, cancellation, immutable snapshots, bounded retries, contracts, budgets, settings, and trace export. One test sweeps six scenarios across five call budgets and three retry budgets: **90 configurations**, within the 14-test suite.

The separate scripted eval produced:

```text
PASS healthy: completed, 2 tool calls
PASS recovery: completed, 3 tool calls
PASS exhausted: failed, 2 tool calls
PASS badArguments: failed, 0 tool calls
PASS badResult: failed, 1 tool calls
PASS forbidden: failed, 0 tool calls
6/6 scripted workflow expectations matched. This does not measure model or agent quality.
```

Some expected outcomes are failures. A forbidden tool stopping before execution is correct behavior for that case. The eval checks final state and call count; the broader test suite checks additional invariants. Neither produces a model-quality score.

## Follow a successful run

The default configuration permits three total calls and one retry. A healthy run uses two calls: one lookup and one simulated publication.

| Action | Resulting state | Calls used |
| --- | --- | --- |
| Create the run | `ready` | 0 |
| Step: record the proposal | `validate_call` | 0 |
| Step: validate tool and arguments | `read_pending` | 0 |
| Step: simulate lookup and validate output | `awaiting_approval` | 1 |
| Step while approval is pending | `awaiting_approval` | 1 |
| Approve | `write_pending` | 1 |
| Step: simulate publication | `completed` | 2 |

The normal step at the approval pause returns the same snapshot. Advancing the workflow cannot grant approval. An explicit approval action changes the state to `write_pending`; it does not immediately execute the write. The next step checks the approved flag, result validity, and remaining budget before completing.

The [engine](../../engine.js) clones snapshots before changing them. Its events explain the proposal, checks, lookup, approval request, decision, and simulated write. States tell me where execution is; events tell me how it got there. The no-op step appears in the reproduction script's execution table, but adds no engine event.

## The useful failure: approval with no budget

I repeated the healthy scenario with `maxCalls: 1`. The lookup consumed the only call and the workflow paused for approval as before. After the scripted approval, the next step ended in `failed` with one call used:

> Tool-call budget exhausted before simulated publication.

Nothing was published externally in either run. Within the simulation, the second run never executed its write.

This is the distinction I want to remember: approval answers whether an action is permitted by the human decision; the call budget answers whether execution can continue within its configured limit. Approval does not replenish that budget.

Retries consume the same budget. In the recovery scenario, two lookup attempts leave room for the simulated write only when at least three calls are available. The default retry limit of one means an initial attempt plus one retry, not one total attempt.

## Reproduce the two traces

From a current checkout containing this post:

```sh
git clone https://github.com/vaidveena/agent-replay.git
cd agent-replay
node --version
npm test
npm run eval
node docs/baseline/reproduce.mjs > /tmp/agent-replay-baseline.json
```

The [reproduction script](../baseline/reproduce.mjs) steps through both runs, explicitly supplies the approval action, and asserts the expected states and call counts. Compare its output with the [recorded traces](../baseline/traces.json). The [baseline record](../baseline/README.md) preserves the original test and eval output.

To inspect the workflow visually, serve the repo with `python3 -m http.server 4190 --bind 127.0.0.1`, open `http://127.0.0.1:4190`, and select the happy path. Step through once with the default budget, then reset with a one-call budget. Predict the next state before advancing.

## What this baseline establishes

The existing checks passed in this environment, and the two traced runs behaved as the code specifies. I now have a concrete baseline for discussing validation, approval, retries, and execution limits.

A browser simulator cannot enforce production authorization: its state is inspectable and modifiable. A real harness would need trusted enforcement, live-service error handling, and evaluations of model-generated decisions. These scenarios also omit persistent execution, concurrency, and semantic answer quality.

Next week, I will define a small reviewed evaluation set before adding model-generated proposals. The question for readers: **which failure case would you add before connecting a model to this workflow?**
