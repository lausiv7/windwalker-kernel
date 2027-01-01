# WindWalker Kernel

**Keep your UI and business functions. Turn one recurring workflow into an editable, resumable agent app.** WindWalker is a local-first SDK with an MCP scaffolder. Wrap existing functions as tools, describe the workflow as a skill, and connect questions and results to your screen. Once it works, reuse the runtime for your next app instead of rebuilding execution and recovery.

[한국어](README.ko.md) · [Agent Engine](https://ww.d-tok.com/s/agent-engine/) · [Developer docs preview](https://ww.d-tok.com/s/agent-engine/guide/)

## Contents

- [Architecture and run lifecycle](#what-you-build-what-windwalker-runs)
- [Quickstart: run the local app](#build-and-run-your-first-app)
- [Migrate an existing workflow](#convert-one-workflow-in-an-existing-app)
- [Connect Codex or Claude Code](#connect-in-five-minutes)
- [Commerce adoption roadmap](#commerce-workflows-keep-your-ui-reuse-the-work)
- [SDK, HTTP and MCP examples](#integrate-by-sdk-or-local-mcp)
- [Advanced MCP tools](#advanced-mcp-tools)

![15-second demo: design, resume and finish an agent app](examples/agent-app-builder/teaser.gif)

[Try the browser builder](https://ww.d-tok.com/s/agent-app-builder-demo/)

### Where it fits

| Tool | What it is built for | WindWalker starting point |
| --- | --- | --- |
| [OpenClaw](https://docs.openclaw.ai/concepts/agent) | Skill-enabled assistants connected to channels | Embed a repeatable workflow in your own app and UI |
| [Mastra](https://mastra.ai/docs) / [LangGraph](https://docs.langchain.com/oss/javascript/langgraph/overview) | Agent and workflow frameworks, including resumable flows | [Migrate one existing workflow](#convert-one-workflow-in-an-existing-app): keep its UI and functions, then run both versions on the same input to verify the result matches. |
| [Temporal](https://docs.temporal.io/ai) | Durable distributed workflows | Start with local SQLite; Temporal worker integration is a planned operating path |
| Codex / Claude Code | Write and modify app code with a model | Use the host to build or change a skill; keep runtime state in the app's SDK |

### What you build, what WindWalker runs

Keep your UI and domain tools. Describe the steps in a skill; the SDK provides the execution state, questions and completed output your UI renders. Claude Code or Codex can call the MCP scaffolder to help put the files in your project.

```mermaid
flowchart LR
    H[Claude Code or Codex] -->|MCP scaffold| S[App skill]
    D[Developer] --> S
    S --> R[WindWalker SDK]
    T[Your tool adapters] --> R
    U[Your app UI] <-->|Questions and results| R
    R <--> C[(Local checkpoints)]
```

```mermaid
sequenceDiagram
    actor User
    participant UI as Your UI
    participant SDK as WindWalker SDK
    participant DB as Local state
    User->>UI: Start with team updates
    UI->>SDK: Execute the skill
    SDK->>DB: Save progress and pending question
    SDK-->>UI: Ask for the missing owner
    Note over UI,DB: Close and reopen the app
    UI->>SDK: Resume by run ID
    SDK->>DB: Load checkpoint
    User->>UI: Supply the owner
    UI->>SDK: Continue the existing run
    SDK-->>UI: Return the finished handoff
```

### Build and run your first app

```sh
git clone https://github.com/lausiv7/windwalker-kernel.git
cd windwalker-kernel
npm ci
node examples/team-close/local-app.mjs
```

**Pause on a missing answer and resume after restarting the process.** Open `http://127.0.0.1:4317`. Start a handoff, stop and restart the server when asked who owns the next action, then reopen the same URL and answer. The app completes the saved handoff. **Switch to compact format** changes the skill version; **Restore original format** switches it back. The page is an example consumer of the SDK, not part of the engine.

![Local browser app after resuming and completing the team handoff](examples/team-close/demo-completed.png)

| If you are… | Use… |
| --- | --- |
| Building in Claude Code or Codex | [Register MCP](#connect-in-five-minutes), then ask: “Read `examples/team-close/skill.json` and call `app_scaffold`. Put the returned files in my project and implement the two tool adapters.” |
| Integrating directly into your app | Install from a pinned GitHub commit or local package, import `createAppRuntime` from `windwalker-kernel/app-sdk`, and map `status`, `question` and `result` to your UI. The [sample](examples/team-close/local-app.mjs) shows all three. |

MCP calls real tooling: `app_scaffold` validates the skill and returns SDK starter files. Your coding host writes those into your project. The SDK handles execution; the prompt is how you describe the app. The local adapter contract uses synchronous, pure JSON operations. Network calls and cloud deployment are separate adapter work.

### Two paths to the same local runtime

**MCP → your project.** After registering the server, ask Claude Code or Codex:

> Call `app_scaffold` with `examples/team-close/skill.json`. Save the returned `app.mjs` and `skill.json` into a new project. Copy `examples/team-close/tools.mjs` beside them, install `windwalker-kernel` from this checkout, and run the app with `notes: "Design ready"` and `owner: "Mina"`.

Verify the app runs rather than just reviewing the generated files:

```sh
node --input-type=module -e 'import {start,runtime} from "./app.mjs"; const r=start({notes:"Design ready",owner:"Mina"}); console.log(runtime.advance(r.run_id,r.revision).result); runtime.close()'
```

**SDK → your project.** No MCP is needed. In a sibling project, after `npm ci` in the kernel checkout, run `npm install ../windwalker-kernel`. Import `createAppRuntime` from `windwalker-kernel/app-sdk`, register your tool functions and connect `start`, `status`, `answer` and `advance` to your existing UI. [Working local web app](examples/team-close/local-app.mjs) · [Existing app conversion](examples/legacy-to-agent).

### Why save a repeatable workflow?

Use chat for one-off exploration. Use a skill when the work comes back: it retains what counts as done, where to pause for missing information, and which finished outputs can be reused. The steps are editable; what stays stable is the run and result contract. A model can interpret changing inputs or propose a new workflow, while the SDK runs registered tools and preserves progress.

## More ways to use the SDK

### Change a weekly report without recomputing the earlier work

```sh
node examples/weekly-report/demo.mjs
```

**Change the report without recomputing the first aggregate.** The example first produces a sales summary. A fixture then supplies a revised plan that checks notes for a 20% drop and asks the owner when context is missing in the sample. Reopen the runtime, answer, and get the final brief. The script asserts the aggregate and context adapters each ran **once**. This tests the runtime with a pre-authored plan, not model interpretation or automatic branch selection.

### Another use case: build an agent app inside your own product

Try the [mini agent app builder](https://ww.d-tok.com/s/agent-app-builder-demo/): edit the goal and question, choose a result format, then build and answer the preview. Download `skill.json` to use the same definition with the [local SDK example](examples/team-close). The hosted preview runs in the browser; the local sample demonstrates the SDK and SQLite checkpoints.

![Mini builder: edit a skill on the left and run the resulting app on the right](examples/agent-app-builder/demo.png)

### Convert one workflow in an existing app

**Runnable example; broader migration support is in development.** This example covers one report. It does not automatically convert an arbitrary application.

![Migration architecture: keep the baseline, add a versioned skill, and verify parity before rollout](examples/legacy-to-agent/architecture.svg)

**Keep the existing UI and verify the same output before changing the workflow.** The [conversion example](examples/legacy-to-agent) wraps an existing report filter and formatter. The old entry point always uses 5 hours and assigns Operations; the new skill applies the requested threshold, pauses for a missing owner, and completes the report after restart. The example also checks that the new path produces the same report under the old settings.

1. Record the existing output with a fixture and keep the old route.
2. Wrap the existing functions as tools, connect the skill to a test route, and render questions and results in your UI.
3. Verify parity, a changed threshold, and resume after restart before switching one workflow over.

```sh
node examples/legacy-to-agent/demo.mjs
```

## Connect in five minutes

Run in a POSIX shell with Node.js 22.13+, then choose one host. Local MCPs appear in your host only after registration; this GitHub repository is not a marketplace listing.

```sh
git clone https://github.com/lausiv7/windwalker-kernel.git
cd windwalker-kernel
npm ci
```

**Codex CLI**

```sh
codex mcp add windwalker -- node "$PWD/mcp.mjs"
codex mcp list
```

**Claude Code**

```sh
claude mcp add --transport stdio --scope local windwalker -- node "$PWD/mcp.mjs"
claude mcp list
```

Start a new session in this checkout after registering. In an interactive session, `/mcp` shows the connected server and its tools. [Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) · [Claude Code MCP](https://code.claude.com/docs/en/mcp)

For MCP clients that accept `mcpServers` JSON, such as Claude Desktop, use the equivalent local configuration. Replace the absolute paths before starting the client:

```json
{
  "mcpServers": {
    "windwalker": {
      "command": "node",
      "args": ["/absolute/path/to/windwalker-kernel/mcp.mjs"],
      "env": {"WW_KERNEL_DIR": "/absolute/path/to/windwalker-data"}
    }
  }
}
```

## Commerce workflows: keep your UI, reuse the work

Start with one job your team already does, such as reviewing a supplier’s order confirmation. Map your existing records into a versioned set of commerce concepts—orders, items, and quantities—then run a skill against that input. Your UI decides how to present the evidence, review queue, and result. You can change a file format or add a connector without rewriting the workflow for each source.

`Your files or APIs → input adapter → shared commerce contract → workflow + review → your UI`

The shared contract is about interoperability, not transferring ownership of your data. The local examples run in your environment and do not upload your records. A workflow shared with another store can carry its input contract, rules, and sample data; each store supplies its own records and authorizes its own actions.

| Adoption stage | What you can do |
| --- | --- |
| **1 · Local workflows — preview today** | Start with a file or JSON fixture and verify one job locally. The public SDK and local MCP examples demonstrate execution, review, and results. |
| **2 · Connect existing systems — planned** | Use supported store APIs as additional inputs under the same contract. Add notifications without changing the core workflow. |
| **3 · More integration surfaces — planned** | Expose selected commerce tools through additional API and MCP transports. Evaluate WebMCP separately. This is separate from the available local stdio example. |
| **4 · Reuse across stores — planned** | Apply compatible workflows to additional stores with each store’s own mapping and policies. Add team review where needed. |

Start with the [local HTTP and MCP example](#run-the-http-and-mcp-browser-example). It uses a synthetic order to show what stays the same when you change the integration path.

## Integrate by SDK or local MCP

- **Application API:** Call the JavaScript SDK inside your app for registered tools, questions, checkpoints and results. The local HTTP routes in the sample app are integration examples, not a hosted public API.
- **Local MCP:** Run `node mcp.mjs` over stdio. `app_scaffold` generates SDK starter files; the advanced `ww_*` tools run their own manifest-backed workflows against local SQLite. They do not operate a Seller Morning Desk browser session.
- **Verify it:** Run `npm ci` and `npm test` (Node.js 22.13+). The tests cover a real stdio round trip, an external app running the scaffold, restart and resume, approval receipts, and local output. They use fixtures, not live store data.

Seller Morning Desk has a separate browser runtime and IndexedDB. Its shared commerce JSON contracts and reusable skill packs are a separate integration track. This repository does not publish a remote Seller Morning Desk API, MCP connector or WebMCP endpoint.

### Run the HTTP and MCP browser example

After `npm ci`, run `node examples/local-interfaces/demo.mjs` and open `http://127.0.0.1:4327`. The two buttons compare the same `order-close` manifest, synthetic order and policy: tolerance 0 requires review; tolerance 2 yields the same local result, 98 units.

**Local HTTP API:** The browser posts to a loopback-only route, which calls the kernel directly.

![Actual browser run using the local HTTP API](examples/local-interfaces/http.png)

**Local MCP:** The browser calls its own local backend, which opens a real stdio MCP session and invokes `ww_plan`, `ww_run` and `ww_finalize`.

![Actual browser run using the local stdio MCP adapter](examples/local-interfaces/mcp.png)

Your app owns its UI. SDK users wire engine state to that UI directly; MCP users display the results returned by their MCP client. These examples need no API key and do not connect to hosted WindWalker accounts, cloud snapshots, or an LLM.

<a name="generic-runtime"></a>

## Advanced MCP tools

For batch reconciliation, expense review, local approval receipts and the legacy CSV API, see the [advanced MCP guide](ADVANCED-MCP.md). These tools are separate from the app-building quickstart.
