# WindWalker Kernel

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
