# WindWalker Kernel

**Keep your UI and business functions. Turn one recurring workflow into an editable, resumable agent app.** WindWalker is a local-first SDK with an MCP scaffolder. Wrap existing functions as tools, describe the workflow as a skill, and connect questions and results to your screen. Once it works, reuse the runtime for your next app instead of rebuilding execution and recovery.

[한국어](README.ko.md) · [Agent Engine](https://ww.d-tok.com/s/agent-engine/) · [Developer docs preview](https://ww.d-tok.com/s/agent-engine/guide/)

![15-second demo: design, resume and finish an agent app](examples/agent-app-builder/teaser.gif)

[Try the browser builder](https://ww.d-tok.com/s/agent-app-builder-demo/)

### Where it fits

| Tool | What it is built for | WindWalker starting point |
| --- | --- | --- |
| [OpenClaw](https://docs.openclaw.ai/concepts/agent) | Skill-enabled assistants connected to channels | Embed a repeatable workflow in your own app and UI |
| [Mastra](https://mastra.ai/docs) / [LangGraph](https://docs.langchain.com/oss/javascript/langgraph/overview) | Agent and workflow frameworks, including resumable flows | Start by wrapping one existing function set and preserve its behavior with a parity test |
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

Open `http://127.0.0.1:4317`. Start a handoff, stop and restart the server when asked who owns the next action, then reopen the same URL and answer. The app completes the saved handoff. **Switch to compact format** changes the skill version; **Restore original format** switches it back. The page is an example consumer of the SDK, not part of the engine.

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

The example first produces a sales summary. A fixture then supplies a revised plan that checks notes for a 20% drop and asks the owner when context is missing in the sample. Reopen the runtime, answer, and get the final brief. The script asserts the aggregate and context adapters each ran **once**. This tests the runtime with a pre-authored plan, not model interpretation or automatic branch selection.

### Another use case: build an agent app inside your own product

Try the [mini agent app builder](https://ww.d-tok.com/s/agent-app-builder-demo/): edit the goal and question, choose a result format, then build and answer the preview. Download `skill.json` to use the same definition with the [local SDK example](examples/team-close). The hosted preview runs in the browser; the local sample demonstrates the SDK and SQLite checkpoints.

![Mini builder: edit a skill on the left and run the resulting app on the right](examples/agent-app-builder/demo.png)

### Convert one workflow in an existing app

Keep the existing UI and business functions. The [conversion example](examples/legacy-to-agent) wraps an existing report filter and formatter. The old entry point always uses 5 hours and assigns Operations; the new skill applies the requested threshold, pauses for a missing owner, and completes the report after restart. The example also checks that the new path produces the same report under the old settings.

```sh
node examples/legacy-to-agent/demo.mjs
```

## Reconciliation example

**Turn a spreadsheet and scattered replies into a final result.** The host reads the messages and proposes rules. WindWalker runs those rules locally, keeps the work across restarts, and shows only the rows that need a decision. [한국어](README.ko.md)

![15-second replay: supplier messages become one automatic confirmation, two review items, then a final result](demo.gif)

*Replay of real local MCP calls with synthetic inputs, not a recording of Claude's UI.*

| Input | What comes out |
| --- | --- |
| `ORDER-03`: 50 requested, 50 confirmed by Friday | **Confirmed** automatically under the example rule |
| `ORDER-01`: 100 ordered, 80 offered this week | **Review** with the supplier’s quoted reply |
| `ORDER-02`: no reply | **Review**; deferring it leaves it out of the final result |

### Try it before connecting a host

```sh
git clone https://github.com/lausiv7/windwalker-kernel.git
cd windwalker-kernel
npm ci
node examples/demo.mjs
```

Requires Node.js 22.13+. The demo runs real `stdio` tools with a synthetic approval fixture. No model account or WindWalker server is needed for the demo. For your own inputs, [connect Claude Code or Codex](#connect-in-five-minutes) or use the JSON configuration below.

### Use the same kernel for other work

| Skill | Example decision |
| --- | --- |
| [Order close](skills/order-close) | Match quantity and check the delivery cutoff |
| [Expense close](skills/expense-close) | Apply the team's expense limit to receipt evidence |
| [Interview scheduling](skills/interview-scheduling) | Check availability and the proposed date |

Copy a skill folder to contribute one: declare typed fields in `manifest.json`, describe the host's mapping in `SKILL.md`, and include a synthetic test case. Existing rule operators require no backend changes.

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

**Try the order example in a connected host:** “Read `examples/sample-orders.csv`, `skills/order-close/SKILL.md` and its manifest. Confirm orders whose quantity matches and whose delivery is by Friday, December 18, 2026. Supplier replies: ORDER-01 can ship 80 on Thursday, 20 next week; ORDER-03 confirms all 50 on Friday. Run `ww_plan` and `ww_run`. Show the exceptions and stop before approval.”

To finish, the operator reviews the decision and creates a local [approval receipt](#generic-runtime) outside the agent. A chat message alone is not authorization. `ww_finalize` returns JSON; CSV export is available in the legacy order tools.

## First run: try an expense close

Paste this into Codex or Claude Code from the repository directory:

> Read `skills/expense-close/SKILL.md`, its `manifest.json`, and the expense case in `examples/generic-cases.json`. Use the WindWalker `ww_*` MCP tools, not a shell substitute. Run the case with a 3,000-minor-unit cap and show the review row without resolving it. Then, for this synthetic demo only, replan the same run with a cap of 4,000 and finalize. Show the final records.

| Stage | Expected response |
| --- | --- |
| Cap **3,000**, receipt **3,400** | `awaiting_review` for entity `A`; include the source quote. |
| Same input, cap revised to **4,000** | `ready`; the new plan has a different hash. |
| Finalize | `finalized`; entity `A` has `amount_minor: 3400` and `receipt_verified: true`. |

```mermaid
flowchart LR
    H[Host reads skill, source and goal] --> P[Plan: typed data and rules]
    P --> R[Run: validate and evaluate]
    R -->|Needs judgment| Q[Review with human receipt]
    Q --> F[Finalize: result JSON]
    R -->|Ready| F
    R -.->|Changed inputs or policy| P
```

To test approval instead of changing the cap, leave the first run at `awaiting_review` and follow the receipt instructions below. To test resuming, restart the host and call `ww_status` with the same `run_id`. Both paths are exercised by `npm test` without a model account.

## Generic runtime

Copy a `skills/` directory. `SKILL.md` guides the host; `manifest.json` declares the skill ID, version and typed fields (`text`, `number`, `boolean`, `date`). No kernel changes are needed for tasks that fit the existing operations. See [fixtures](examples/generic-cases.json) and [wire test](runtime.test.mjs).

1. `ww_plan`: send the manifest as `skill`, goal, `master` entities, source text keyed by source ID, candidate patches with evidence quotes (`signals`), and the rules proposed for this run. To revise, pass `run_id` and `expected_revision`.
2. `ww_run`: evaluates `eq`, `changed`, `lte`, `gte` and `delta_abs_lte`. A rule is an AND of conditions; review rules override accept rules. Missing, conflicting or otherwise unresolved input goes to review. These are run-local proposals: have the user confirm consequential thresholds before execution; the kernel does not infer policy authorization.
3. `ww_review`: requires a receipt made separately by the operator in `<WW_KERNEL_DIR>/approvals/<id>.json`. Include `run_id`, `revision`, `plan_hash`, `review_hash`, `expires_at` and `decisions` (`entity_id` plus `accept`, `keep` or `defer`). Pass the same decisions plus `approval_ref` to the tool. Do not grant untrusted agents filesystem access to that directory.
4. `ww_finalize`: returns accepted records and deferred IDs as JSON; no network side effects. `ww_status` resumes a run by ID. Mutations take an idempotency key; noninitial calls require the current revision. Changing the input or policy replaces the plan and requires fresh review.

The runtime has no telemetry, marketplace sync or remote MCP. `SKILL.md` cannot introduce arbitrary operators, connectors or cross-record policies by itself. Source quotes are checked for presence, not semantic entailment. The current local trust boundary is the OS user.

## Legacy order CSV tools

```sh
npm ci
npm test
node mcp.mjs
```

This is a `stdio` server; start it from an MCP host rather than expecting a web page. Configure its command as `node` and its argument as the absolute path to `mcp.mjs`. Use an absolute `WW_KERNEL_DIR` for isolated state, or use the default `~/.windwalker-kernel`. To test the npx packaging locally, run `npm pack` and use `npx --package <absolute-tarball-path> windwalker-kernel` as the host command. No npm registry release is required.

Try [the sample CSV](examples/orders.csv). Give the host a supplier reply for ORDER-01 only. Ask it to propose a cutoff and tolerance, run reconciliation, and show the missing ORDER-02. See the [agent skill](skills/reconcile/SKILL.md) for the exact review sequence.

For a human approval, create `<WW_KERNEL_DIR>/approvals/<receipt-id>.json` **outside the agent** after reviewing the displayed batch. Include `batch_id`, `revision`, `expires_at` (ISO timestamp), and `decisions`, for example `[{"id":"ORDER-02","action":"defer"}]`. Use the identical decisions when calling `resolve_exceptions`. Only the local OS user is the trust boundary in this preview: do not grant the host shell or filesystem write access to the approvals directory for a security-sensitive workflow. Evidence excerpts are checked for presence, not independently fact-checked.
