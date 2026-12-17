# Convert an existing app without rewriting it

Run `node examples/legacy-to-agent/demo.mjs` after `npm ci`.

| Before | After |
| --- | --- |
| `legacyReport()` always picks work ≥5h and prints it under Operations. | The same filter and formatter receive the workflow's requested threshold and owner. |
| Existing code executes the whole report immediately. | The SDK saves the filtered report, asks for the missing owner, and continues after restart. |

[`legacy.mjs`](legacy.mjs) remains the original entry point. [`converted.mjs`](converted.mjs) wraps two existing functions and adds an app skill. A real product can call `start`, display `question` in its existing UI, then call `answer` and `advance`. Preserve the old entry point while migrating one workflow at a time. An LLM can help extract adapters and propose a skill from existing code; this example uses an explicit definition and needs no model.
