import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

test('stdio round trip, restart, human approval, replay-safe CSV',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ww-kernel-test-'));
 let c;
 const connect=async()=>{
  c=new Client({name:'smoke',version:'1'});
  await c.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./mcp.mjs',import.meta.url))],env:{WW_KERNEL_DIR:dir}}));
 };
 const call=async(name,args,err=false)=>{const r=await c.callTool({name,arguments:args});assert.equal(!!r.isError,err,r.content?.[0]?.text);return r.structuredContent;};
 try{
  await connect();assert.equal((await c.listTools()).tools.length,11);
  const rules={cutoff:'2026-12-18',quantityTolerance:0,allowPartial:false};
  const input={idempotency_key:'in',csv:'id,qty,date\nA,10,2026-12-18\nB,20,2026-12-18',raw_messages_text:'A confirms 10',user_goal:'Close batch',replies:[{id:'A',qty:10,date:'2026-12-18',evidence:'A confirms 10'}],proposed_rules:rules};
  const draft=await call('ingest_and_propose_rules',input);
  await call('ingest_and_propose_rules',{...input,user_goal:'changed'},true);
  const b=await call('run_reconciliation',{batch_id:draft.batch_id,expected_revision:1,rules_json:rules,idempotency_key:'run'});
  assert.equal(b.status,'awaiting_review');await c.close();await connect();
  assert.deepEqual(await call('get_run_status',{batch_id:b.batch_id}),b);
  const decisions=[{id:'B',action:'defer'}], base={batch_id:b.batch_id,expected_revision:b.revision,idempotency_key:'review',decisions,approval_ref:'human'};
  await call('resolve_exceptions',base,true);
  mkdirSync(join(dir,'approvals'));writeFileSync(join(dir,'approvals','human.json'),JSON.stringify({batch_id:b.batch_id,revision:b.revision,expires_at:new Date(Date.now()+60000).toISOString(),decisions}));
  const ready=await call('resolve_exceptions',base);assert.equal(ready.status,'ready');
  const finish={batch_id:b.batch_id,expected_revision:ready.revision,idempotency_key:'done',publish_links:false};
  const done=await call('finalize_and_publish_portals',finish);
  assert.equal(readFileSync(done.saved_file_path,'utf8'),'id,qty,date\nA,10,2026-12-18\n');
  assert.deepEqual(await call('finalize_and_publish_portals',finish),done);
  await call('resolve_exceptions',{...base,idempotency_key:'stale'},true);
  const revised=await call('ingest_and_propose_rules',{...input,batch_id:b.batch_id,expected_revision:done.revision,idempotency_key:'revision'});
  assert.equal(revised.status,'draft');assert.equal(revised.revision,done.revision+1);
 }finally{await c?.close();}
});
