# Agent Replay baseline — December 28, 2026

Baseline source: `b835107d792593626987f6ecafbfa82d6ced8f79`.
Runtime: Node.js `v22.18.0`. No dependency installation, network execution, or model calls were needed.

- [Original test output](tests.tap.txt): 14 tests passed, none failed. One test covers 90 scenario/budget configurations.
- [Original scripted eval output](eval.txt): all six expected state/call-count pairs matched, including expected failures.
- [Recorded execution and traces](traces.json): successful healthy run and approved healthy run with an exhausted one-call budget.
- [Reproduction script](reproduce.mjs): explicit steps and scripted approval, with assertions. Run `node docs/baseline/reproduce.mjs` from the repo root. Output is deterministic and should match `traces.json` while the engine is unchanged.
- [Blog walkthrough](../blog/2026-12-28-what-an-agent-harness-does.md).

The two captured npm outputs were rerun while preparing this record. Test timings are incidental and may differ on another machine. The simulation checks software behavior, not model quality. The reproduction script and documentation were added after the baseline source commit; the engine and existing tests were not changed.
