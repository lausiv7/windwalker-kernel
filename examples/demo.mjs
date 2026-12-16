import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';

const dir=mkdtempSync(join(tmpdir(),'ww-demo-'));
const c=new Client({name:'synthetic-demo',version:'1'});
await c.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../mcp.mjs',import.meta.url))],env:{WW_KERNEL_DIR:dir}}));
try {
 const raw=['ORDER-01: 80 units Thursday, 20 next week.','ORDER-03: all 50 units Friday morning.'];
 const tool=async(name,args)=>{const res=await c.callTool({name,arguments:args});if(res.isError)throw Error(res.content[0].text);return res.structuredContent;};
 const csv=readFileSync(new URL('./sample-orders.csv',import.meta.url),'utf8');
 const master=csv.trim().split('\n').slice(1).map(x=>{const [entity_id,quantity,delivery]=x.split(',');return {entity_id,fields:{quantity:Number(quantity),delivery}};});
 const skill=JSON.parse(readFileSync(new URL('../skills/order-close/manifest.json',import.meta.url)));
 const p=await tool('ww_plan',{idempotency_key:'plan',skill,goal:'Confirm matching quantities due by Friday. Review the rest.',master,sources:{supplier:raw.join('\n')},signals:[{entity_id:'ORDER-01',patch:{quantity:80,delivery:'2026-12-17'},source_id:'supplier',quote:raw[0]},{entity_id:'ORDER-03',patch:{quantity:50,delivery:'2026-12-18'},source_id:'supplier',quote:raw[1]}],rules:[{id:'match-by-friday',effect:'accept',all:[{field:'quantity',op:'delta_abs_lte',value:0},{field:'delivery',op:'lte',value:'2026-12-18'}]}]});
 const args=(r,key)=>({run_id:r.run_id,expected_revision:r.revision,idempotency_key:key});
 const q=await tool('ww_run',args(p,'run'));
 assert.deepEqual(q.rows.map(x=>x.status),['review','review','accepted']);
 // Synthetic fixture only. In real use the operator creates the receipt outside the agent.
 const decisions=[{entity_id:'ORDER-01',action:'accept'},{entity_id:'ORDER-02',action:'defer'}];
 mkdirSync(join(dir,'approvals'));writeFileSync(join(dir,'approvals/demo.json'),JSON.stringify({run_id:q.run_id,revision:q.revision,plan_hash:q.plan_hash,review_hash:q.review_hash,expires_at:new Date(Date.now()+60000).toISOString(),decisions}));
 const r=await tool('ww_review',{...args(q,'review'),approval_ref:'demo',decisions});
 const result=(await tool('ww_finalize',args(r,'finalize'))).result;
 assert.deepEqual(result.records.map(x=>x.fields.quantity),[80,50]);assert.deepEqual(result.deferred,['ORDER-02']);
 console.log(JSON.stringify({raw,queue:q.rows,result},null,2));
} finally {await c.close();}
