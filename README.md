# WindWalker Kernel

**v0.2: Write a skill, not a backend.** The same local runtime now runs order reconciliation, expense close and interview scheduling with different skill manifests. The order CSV tools below are retained for v0.1 compatibility.

## Generic runtime

Copy a `skills/` directory. `SKILL.md` guides the host; `manifest.json` declares the skill ID, version and typed fields (`text`, `number`, `boolean`, `date`). No kernel changes are needed for tasks that fit the existing operations. See [fixtures](examples/generic-cases.json) and [wire test](runtime.test.mjs).

1. `ww_plan`: send the manifest as `skill`, goal, `master` entities, source text keyed by source ID, candidate patches with evidence quotes (`signals`), and the rules proposed for this run. To revise, pass `run_id` and `expected_revision`.
2. `ww_run`: evaluates `eq`, `changed`, `lte`, `gte` and `delta_abs_lte`. A rule is an AND of conditions; review rules override accept rules. Missing, conflicting or otherwise unresolved input goes to review. These are run-local proposals: have the user confirm consequential thresholds before execution; the kernel does not infer policy authorization.
3. `ww_review`: requires a receipt made separately by the operator in `<WW_KERNEL_DIR>/approvals/<id>.json`. Include `run_id`, `revision`, `plan_hash`, `review_hash`, `expires_at` and `decisions` (`entity_id` plus `accept`, `keep` or `defer`). Pass the same decisions plus `approval_ref` to the tool. Do not grant untrusted agents filesystem access to that directory.
4. `ww_finalize`: returns accepted records and deferred IDs as JSON; no network side effects. `ww_status` resumes a run by ID. Mutations take an idempotency key; noninitial calls require the current revision. Changing the input or policy replaces the plan and requires fresh review.

The runtime has no telemetry, marketplace sync or remote MCP. `SKILL.md` cannot introduce arbitrary operators, connectors or cross-record policies by itself. Source quotes are checked for presence, not semantic entailment. The current local trust boundary is the OS user.

## Installation and legacy order tools

**Close a batch, not a chat.** Reconcile an order sheet against supplier replies, pause on exceptions, then export a verified result. State survives restarting the MCP client. [한국어](README.ko.md)

Local preview · Node.js 22.13+ · SQLite · no account or WindWalker server required. The host proposes structured rules and evidence; the kernel checks and runs them. It does not independently interpret free text or call a model. No remote MCP, sharing portal, payments, or external writes ship in this version.

```sh
npm ci
npm test
node mcp.mjs
```

This is a `stdio` server; start it from an MCP host rather than expecting a web page. Configure its command as `node` and its argument as the absolute path to `mcp.mjs`. Use an absolute `WW_KERNEL_DIR` for isolated state, or use the default `~/.windwalker-kernel`. To test the npx packaging locally, run `npm pack` and use `npx --package <absolute-tarball-path> windwalker-kernel` as the host command. No npm registry release is required.

Try [the sample CSV](examples/orders.csv). Give the host a supplier reply for ORDER-01 only. Ask it to propose a cutoff and tolerance, run reconciliation, and show the missing ORDER-02. See the [agent skill](skills/reconcile/SKILL.md) for the exact review sequence.

For a human approval, create `<WW_KERNEL_DIR>/approvals/<receipt-id>.json` **outside the agent** after reviewing the displayed batch. Include `batch_id`, `revision`, `expires_at` (ISO timestamp), and `decisions`, for example `[{"id":"ORDER-02","action":"defer"}]`. Use the identical decisions when calling `resolve_exceptions`. Only the local OS user is the trust boundary in this preview: do not grant the host shell or filesystem write access to the approvals directory for a security-sensitive workflow. Evidence excerpts are checked for presence, not independently fact-checked.
