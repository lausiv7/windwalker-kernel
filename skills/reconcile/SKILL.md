---
name: reconcile-orders
description: Close a local CSV order batch against supplier replies with the WindWalker MCP, preserving review decisions and exporting a verified result.
---

1. Extract order IDs, quantities and delivery dates from supplied replies. Preserve verbatim evidence excerpts. Do not guess or silently drop conflicting replies. Ask for the cutoff or tolerance if missing.
2. Call `ingest_and_propose_rules`, then `run_reconciliation` with the returned revision. For recovery, call `get_run_status`; reuse the original idempotency key only when retrying the identical call. For changed inputs, submit a new revision to the same batch.
3. Show missing and disputed rows. Never create an approval receipt yourself. Ask the human to review and create the receipt as described in the project README, then call `resolve_exceptions` with the same decisions and matching revision.
4. Finalize only from `ready`; return the CSV path and any deferred row IDs. Do not enable external links or claim that a CSV was sent.
