import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,mkdirSync,symlinkSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

const fixture=new URL('./examples/team-close/',import.meta.url);
const definition=JSON.parse(readFileSync(new URL('skill.json',fixture)));
test('MCP builds starter files that an external project can import and execute',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ww-scaffold-'));
 const c=new Client({name:'scaffold-test',version:'1'});
 await c.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./mcp.mjs',import.meta.url))],env:{WW_KERNEL_DIR:dir}}));
 try{
  const invalid=await c.callTool({name:'app_scaffold',arguments:{definition:{...definition,result:'missing'}}});assert.equal(invalid.isError,true);
  const response=await c.callTool({name:'app_scaffold',arguments:{definition}});assert.ok(!response.isError,response.content[0].text);
  const result=response.structuredContent;assert.deepEqual(result.tool_ids,['normalize','write_handoff']);
  mkdirSync(join(dir,'node_modules'));symlinkSync(fileURLToPath(new URL('./',import.meta.url)),join(dir,'node_modules','windwalker-kernel'),'junction');
  for(const [name,content] of Object.entries(result.files))writeFileSync(join(dir,name),content);
  writeFileSync(join(dir,'tools.mjs'),readFileSync(new URL('tools.mjs',fixture)));
  const child=spawn(process.execPath,['--input-type=module','-e',`const {start,runtime}=await import(${JSON.stringify(pathToFileURL(join(dir,'app.mjs')).href)});const r=start({notes:'Ready',owner:'Kim'});console.log(JSON.stringify(runtime.advance(r.run_id,r.revision)));runtime.close();`],{cwd:dir});
  let stdout='';child.stdout.on('data',x=>stdout+=x);const [code]=await once(child,'close');
  assert.equal(code,0);assert.match(JSON.parse(stdout).result,/Next owner: Kim/);
 }finally{await c.close();}
});

test('sample app UI contract: checkpoint, process restart, completion, change, restore',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'ww-app-'));
 const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const origin=`http://127.0.0.1:${port}`;
 const launch=async()=>{const p=spawn(process.execPath,[fileURLToPath(new URL('local-app.mjs',fixture))],{env:{...process.env,WW_APP_DIR:dir,WW_APP_PORT:String(port)}});await Promise.race([once(p.stdout,'data'),once(p,'exit').then(()=>{throw Error('Sample app could not start');})]);return p;};
 const stop=async p=>{const done=once(p,'exit');p.kill();await done;};
 const call=async(action,r={},more={})=>{const res=await fetch(origin+'/api',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({action,run_id:r.run_id,revision:r.revision,...more})});const data=await res.json();assert.ok(res.ok,data.error);return data;};
 let p=await launch();
 try{
  assert.match(await (await fetch(origin)).text(),/Team handoff/);
  const q=await call('start',{}, {notes:'  Ready  \n\nSend tomorrow'});assert.equal(q.status,'needs_input');assert.deepEqual(q.checkpoints,['tidy']);
  await stop(p);p=null;p=await launch();
  assert.deepEqual(await call('status',q),q);
  const final=await call('answer',q,{value:'Kim'});assert.equal(final.result,'Handoff\nReady\nSend tomorrow\nNext owner: Kim');
  const revised=await call('compact',final);assert.equal(revised.result,'Kim — Ready / Send tomorrow');
  const restored=await call('restore',revised);assert.equal(restored.result,final.result);assert.equal(restored.definition_version,0);
 }finally{if(p?.exitCode===null)await stop(p);}
});
