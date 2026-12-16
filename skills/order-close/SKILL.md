---
name: order-close
description: Close a supplier response batch with typed quantity and delivery rules using WindWalker generic MCP tools.
---

Use `manifest.json` in this directory. Match supplier replies to existing IDs. Propose `delta_abs_lte` for quantity tolerance and `lte` for the delivery cutoff using the user's actual policy. Preserve contradictory replies as separate signals. Follow the [generic tool contract](../../README.md#generic-runtime).
