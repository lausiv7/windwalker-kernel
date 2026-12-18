# Quickstart

Use Node.js 22.13 or newer. This installs from source and starts a local example. No model key is required.

```sh
git clone https://github.com/lausiv7/windwalker-kernel.git
cd windwalker-kernel
npm ci
node examples/team-close/local-app.mjs
```

Open `http://127.0.0.1:4317`. Start a run, stop the server while it waits for the owner, restart it, and answer. Switch to compact format and restore the original definition to see the difference between a run's data and its skill version.

## From MCP

```sh
codex mcp add windwalker -- node "$PWD/mcp.mjs"
# Alternative:
claude mcp add --transport stdio --scope local windwalker -- node "$PWD/mcp.mjs"
```

Ask the host to call `app_scaffold` with `examples/team-close/skill.json`, save the returned files in a sibling project, and copy `examples/team-close/tools.mjs` beside them. Install the checkout from that project (`npm install ../windwalker-kernel`). Call `start()` and `runtime.advance()` to verify the scaffold. MCP makes the files; the SDK runs the app.

## Direct SDK

Install the same checkout in your project, then import `createAppRuntime` from `windwalker-kernel/app-sdk`. No MCP client is needed. See the [working UI bindings](https://github.com/lausiv7/windwalker-kernel/blob/main/examples/team-close/local-app.mjs).

[Back to the docs outline](/guide/)
