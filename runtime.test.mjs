import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

const cases=JSON.parse(readFileSync(new URL('./examples/generic-cases.json',import.meta.url)));
test('generic stdio: same five tools, three manifests, dynamic rules, restart and approval',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ww-runtime-'));mkdirSync(join(dir,'approvals'));
 let c;
 const connect=async()=>{c=new Client({name:'generic-test',version:'1'});await c.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./mcp.mjs',import.meta.url))],env:{WW_KERNEL_DIR:dir}}));};
 const call=async(name,args,err=false)=>{const r=await c.callTool({name,arguments:args});assert.equal(!!r.isError,err,r.content?.[0]?.text);return r.structuredContent;};
 try{
  await connect();
  for(const x of cases){
   const skill=JSON.parse(readFileSync(new URL(`./skills/${x.skill}/manifest.json`,import.meta.url)));
   const p={idempotency_key:x.skill,skill,goal:'Apply the stated threshold',master:[{entity_id:'A',fields:x.fields}],sources:{msg:x.quote},signals:[{entity_id:'A',patch:x.patch,source_id:'msg',quote:x.quote}],rules:[{id:'accept-within-policy',effect:'accept',all:[x.condition]}]};
   await call('ww_plan',{...p,signals:[{...p.signals[0],quote:'not in source'}]},true);
   const plan=await call('ww_plan',p), op=(r,k)=>({run_id:r.run_id,expected_revision:r.revision,idempotency_key:k});
   const queued=await call('ww_run',op(plan,'run'));assert.equal(queued.status,'awaiting_review');
   await c.close();await connect();assert.deepEqual(await call('ww_status',{run_id:queued.run_id}),queued);
   await call('ww_finalize',op(queued,'early'),true);
   const decisions=[{entity_id:'A',action:'defer'}], review={...op(queued,'approve'),approval_ref:'human',decisions};
   await call('ww_review',review,true);
   writeFileSync(join(dir,'approvals/human.json'),JSON.stringify({run_id:queued.run_id,revision:queued.revision,plan_hash:queued.plan_hash,review_hash:queued.review_hash,expires_at:new Date(Date.now()+60000).toISOString(),decisions}));
   const ready=await call('ww_review',review);const done=await call('ww_finalize',op(ready,'done'));assert.deepEqual(done.result,{records:[],deferred:['A']});
   const revised=await call('ww_plan',{...p,...op(done,'new-policy'),rules:[{...p.rules[0],all:[{...x.condition,value:x.relaxed}]}]});assert.notEqual(revised.plan_hash,plan.plan_hash);
   const rerun=await call('ww_run',op(revised,'rerun'));assert.equal(rerun.status,'ready');
   const finish=op(rerun,'finish'), final=await call('ww_finalize',finish);assert.deepEqual(final.result.records,[{entity_id:'A',fields:{...x.fields,...x.patch}}]);assert.deepEqual(await call('ww_finalize',finish),final);
  }
 }finally{await c?.close();}
});
