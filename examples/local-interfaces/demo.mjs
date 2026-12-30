import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createRuntime } from '../../runtime.mjs';

const read = url => JSON.parse(readFileSync(new URL(url, import.meta.url), 'utf8'));
const skill = read('../../skills/order-close/manifest.json');
const [example] = read('../generic-cases.json');
const html = readFileSync(new URL('./index.html', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'ww-interfaces-'));
const apiRuntime = createRuntime(join(directory, 'http'));
const port = Number(process.env.WW_INTERFACES_PORT || 4327);
const origin = 'http://127.0.0.1:' + port;

async function reconcile(route) {
  const calls = [];
  const client = route === 'mcp' ? new Client({ name: 'interface-demo', version: '1.0.0' }) : null;
  async function call(name, args) {
    if (!client) {
      calls.push(name);
      return apiRuntime.call(name, args);
    }
    const response = await client.callTool({ name, arguments: args });
    if (response.isError || !response.structuredContent) {
      throw Error(response.content?.[0]?.text || 'MCP tool returned no structured result');
    }
    calls.push(name);
    return response.structuredContent;
  }
  async function evaluate(tolerance) {
    const plan = await call('ww_plan', {
      idempotency_key: randomUUID(),
      skill,
      goal: 'Check a supplier reply against the order quantity',
      master: [{ entity_id: 'PO-101', fields: example.fields }],
      sources: { reply: example.quote },
      signals: [{ entity_id: 'PO-101', patch: example.patch, source_id: 'reply', quote: example.quote }],
      rules: [{ id: 'quantity-tolerance', effect: 'accept', all: [{ ...example.condition, value: tolerance }] }],
    });
    return call('ww_run', { run_id: plan.run_id, expected_revision: plan.revision, idempotency_key: 'run' });
  }
  try {
    if (client) await client.connect(new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL('../../mcp.mjs', import.meta.url))],
      env: { WW_KERNEL_DIR: join(directory, 'mcp') },
    }));
    const strict = await evaluate(0);
    const allowed = await evaluate(2);
    const output = await call('ww_finalize', {
      run_id: allowed.run_id, expected_revision: allowed.revision, idempotency_key: 'final',
    });
    return { route, skill: skill.id, version: skill.version, schemaVersion: skill.schema_version,
      evidence: example.quote, ordered: example.fields.quantity, offered: example.patch.quantity,
      strict: strict.status, allowed: allowed.status, output: output.result, calls };
  } finally {
    await client?.close();
  }
}

createServer(async (req, res) => {
  const send = (status, value) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(value));
  };
  if (req.headers.host !== '127.0.0.1:' + port) return send(403, { error: 'Unexpected host' });
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(html);
  }
  const route = req.url === '/api/http' ? 'http' : req.url === '/api/mcp' ? 'mcp' : null;
  if (req.method !== 'POST' || !route) return send(404, { error: 'Not found' });
  if (req.headers.origin !== origin) return send(403, { error: 'Unexpected origin' });
  req.resume();
  try { send(200, await reconcile(route)); }
  catch (error) { console.error(error.message); send(500, { error: 'Local execution failed; see the terminal.' }); }
}).listen(port, '127.0.0.1', () => console.log(origin));
