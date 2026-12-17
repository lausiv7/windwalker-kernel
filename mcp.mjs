#!/usr/bin/env node
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {z} from 'zod';
import {openStore,rules,decisions} from './core.mjs';
import {createRuntime,runtimeTools} from './runtime.mjs';
import {appDefinition,scaffoldApp} from './app-sdk.mjs';

const store=openStore(process.env.WW_KERNEL_DIR||join(homedir(),'.windwalker-kernel'));
const runtime=createRuntime(process.env.WW_KERNEL_DIR||join(homedir(),'.windwalker-kernel'));
const server=new McpServer({name:'windwalker-kernel',version:'0.3.0'});
server.registerTool('app_scaffold',{description:'Validate a skill definition and return starter project files that embed the WindWalker local SDK. Does not write into your project.',inputSchema:{definition:appDefinition}},({definition})=>{
 try{const data=scaffoldApp(definition);return {structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]};}
 catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}
});
const descriptions={ww_plan:'Validate typed skill manifest, structured evidence and proposed dynamic rules. Create or revise run.',ww_run:'Evaluate the saved plan. Unmatched, conflicting and missing rows require review.',ww_review:'Apply human receipts tied to the plan and exact queue.',ww_finalize:'Materialize the final structured result; omit deferred rows.',ww_status:'Read or resume local workflow state.'};
for(const [name,inputSchema] of Object.entries(runtimeTools))server.registerTool(name,{description:descriptions[name],inputSchema},p=>{
 try{const data=runtime.call(name,p);return {structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]};}
 catch(e){return {isError:true,content:[{type:'text',text:e.code==='ENOENT'?'Approval receipt not found':e.message}]};}
});
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const key={idempotency_key:z.string().min(1).max(150)};
const revision={batch_id:id,expected_revision:z.number().int().positive()};
function tool(name,description,inputSchema){
 server.registerTool(name,{description,inputSchema},p=>{
  try{const data=store.invoke(name,p);return {structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]};}
  catch(e){return {isError:true,content:[{type:'text',text:e.code==='ENOENT'?'Approval receipt not found':e.message}]};}
 });
}
tool('ingest_and_propose_rules','Store a new input revision and validate the host-proposed rules. No external actions.',{...key,batch_id:id.optional(),expected_revision:revision.expected_revision.optional(),csv:z.string().max(1000000),raw_messages_text:z.string().max(300000),user_goal:z.string().max(2000),replies:z.array(z.object({id,qty:z.number(),date:z.string(),evidence:z.string()})).max(3000),proposed_rules:rules});
tool('run_reconciliation','Apply rules and surface missing or conflicting replies.',{...key,...revision,rules_json:rules});
tool('resolve_exceptions','Apply a separately created local human approval receipt.',{...key,...revision,decisions,approval_ref:id});
tool('finalize_and_publish_portals','Write the verified CSV locally. External portals are disabled in Local v0.',{...key,...revision,publish_links:z.boolean().default(false)});
server.registerTool('get_run_status',{description:'Read the current local batch status.',inputSchema:{batch_id:id}},({batch_id})=>{
 try {const data=store.get(batch_id);return {structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]};}
 catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}
});
await server.connect(new StdioServerTransport());
