---
layout: home
hero:
  name: WindWalker Agent Engine
  text: Keep your app. Make one workflow an agent.
  tagline: Developer preview. Reuse your UI and business functions to build an editable workflow that saves progress and resumes when you return.
  actions:
    - theme: brand
      text: Build your first app
      link: /guide/quickstart
    - theme: alt
      text: GitHub · MIT
      link: https://github.com/lausiv7/windwalker-kernel
    - theme: alt
      text: Discuss an enterprise pilot
      link: https://ww.d-tok.com/support/?topic=partnership&subject=WindWalker%20Agent%20Engine%20pilot
features:
  - title: Start with what already works
    details: Register an existing report, calculation, or formatter as a tool. Keep your current UI and entry point while you verify one migrated workflow.
  - title: Change the work, preserve progress
    details: Define the steps in a versioned skill. Save a checkpoint at a question, finish after a restart, or restore the previous definition.
  - title: Build more than one app
    details: Reuse the same engine and UI contract across workflows. Share the skill and its test fixtures, not customer data.
---

## Before and after: one report, two ways to run it

| Existing entry point | Agent app |
| --- | --- |
| Always filters at five hours. Assigns Operations. | Receives the threshold and owner as inputs. |
| Produces the report immediately. | Asks only when the owner is missing, then resumes and produces the report. |
| Same report functions. | Same report functions, now called by the skill. |

Try changing the question or output format below, then download the skill. The embedded builder runs in the browser; the [local SDK walkthrough](/guide/quickstart) uses SQLite and tests process restart.

<iframe title="Interactive WindWalker skill builder" src="https://ww.d-tok.com/s/agent-app-builder-demo/" style="width:100%;height:620px;border:1px solid var(--vp-c-divider);border-radius:12px" loading="lazy"></iframe>

## Integrate in three steps

1. **Register a function** you already trust as a versioned tool.
2. **Define the skill**: inputs, steps, any intermediate question, and the result.
3. **Connect your UI** to run status, pending question, and output.

```js
const runtime = createAppRuntime({ directory: './local-state', tools })
const run = runtime.start(skill, { notes: 'Design ready' })
const state = runtime.advance(run.run_id, run.revision)
// Render state.question when pending; render state.result when completed.
```

## Open source or hands-on help

Use the MIT SDK, MCP scaffolder and examples independently. [Read the developer docs outline](/guide/). For a team migration, [discuss a pilot](https://ww.d-tok.com/support/?topic=partnership&subject=WindWalker%20Agent%20Engine%20pilot) covering one workflow, one baseline, and a controlled rollout.
