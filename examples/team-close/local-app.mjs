import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createAppRuntime} from 'windwalker-kernel/app-sdk';
import {tools} from './tools.mjs';

const skill=JSON.parse(readFileSync(new URL('./skill.json',import.meta.url)));
const runtime=createAppRuntime({directory:process.env.WW_APP_DIR||'.windwalker-team-close',tools});
const port=Number(process.env.WW_APP_PORT||4317);
const origin=`http://127.0.0.1:${port}`;
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Team handoff</title>
<style>body{max-width:620px;margin:3rem auto;padding:0 18px;font:17px system-ui;color:#17263d}textarea,input{display:block;width:95%;padding:8px;margin:8px 0}button{margin:6px 6px 6px 0;padding:8px}pre{white-space:pre-wrap;background:#eef4fa;padding:16px}</style>
<h1>Team handoff</h1><label>Team updates<textarea id="notes">Design ready\nSend revised file tomorrow</textarea></label><button id="start">Start run</button><p id="question"></p><label>Answer<input id="answer" autocomplete="off"></label><button id="submit">Answer and continue</button><button id="compact">Switch to compact format</button><button id="restore">Restore original format</button><pre id="result"></pre>
<script>
let r;
const el=id=>document.getElementById(id);
function show(x){r=x;localStorage.setItem('ww:handoff',r.run_id);el('question').textContent=r.question?.prompt||'';el('result').textContent=r.result||r.status;el('submit').disabled=r.status!=='needs_input';}
async function call(action, extra={}){const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,run_id:r?.run_id,revision:r?.revision,...extra})});const data=await response.json();if(!response.ok)throw Error(data.error);show(data);}
function bind(id,fn){el(id).onclick=()=>fn().catch(e=>el('result').textContent=e.message);}
bind('start',()=>call('start',{notes:el('notes').value}));bind('submit',()=>call('answer',{value:el('answer').value}));bind('compact',()=>call('compact'));bind('restore',()=>call('restore'));
const prior=localStorage.getItem('ww:handoff');if(prior)call('status',{run_id:prior}).catch(e=>el('result').textContent=e.message);
</script></html>`;

createServer(async(req,res)=>{
 const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
 try{
  if(req.headers.host!==`127.0.0.1:${port}`)return json(403,{error:'Unexpected host'});
  if(req.method==='GET'&&req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(html);}
  if(req.method!=='POST'||req.url!=='/api')return json(404,{error:'Not found'});
  if(req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))return json(403,{error:'Unexpected origin or content type'});
  let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>32000)return json(413,{error:'Input too large'});}
  const p=JSON.parse(raw);let state;
  if(p.action==='status')return json(200,runtime.status(p.run_id));
  if(p.action==='start')state=runtime.start(skill,{notes:p.notes});
  else if(p.action==='answer')state=runtime.answer(p.run_id,p.revision,p.value);
  else if(p.action==='compact')state=runtime.revise(p.run_id,p.revision,{...skill,steps:skill.steps.map(s=>s.id===skill.result?{...s,tool:'write_compact'}:s)});
  else if(p.action==='restore')state=runtime.restore(p.run_id,p.revision,0);
  else return json(400,{error:'Unknown action'});
  json(200,runtime.advance(state.run_id,state.revision));
 }catch(e){json(400,{error:e.message});}
}).listen(port,'127.0.0.1',()=>console.log(origin));
