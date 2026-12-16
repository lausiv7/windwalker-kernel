---
name: interview-scheduling
description: Reconcile interview time proposals and explicit availability using WindWalker MCP without evaluating applicants.
---

Use `manifest.json` in this directory. Normalize slots to timezone-qualified strings and prefer opaque participant IDs. Flag a slot as available only from explicit availability evidence covering all required participants. Propose acceptance when available and within the supplied day cutoff. No candidate screening, ranking, pay decisions, calendar writes or messages. Follow the [generic tool contract](../../README.md#generic-runtime).
