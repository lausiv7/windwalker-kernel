# Mini agent app builder

[Live browser demo](https://ww.d-tok.com/s/agent-app-builder-demo/). Change the question or result format, preview the app, and download `skill.json`. The preview stores its run on this device; it does not send notes to a server or call an LLM.

To use the exported definition in the SDK, place it next to `tools.mjs` and `local-app.mjs` in a copy of [`team-close`](../team-close), then start the copied app with the SDK installed. The three tool IDs in the builder correspond to the example adapters. Keep your own UI or use the example page as a starting point.
