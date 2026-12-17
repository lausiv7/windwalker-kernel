import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';

const id=z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/).refine(x=>!['constructor','prototype','__proto__'].includes(x));
const type=z.enum(['text','number','boolean','object','array']);
const ref=z.strictObject({from:z.enum(['input','step']),key:id});
const stage=z.discriminatedUnion('kind',[
 z.strictObject({id,kind:z.literal('tool'),tool:id,input:z.record(id,ref),output_type:type}),
 z.strictObject({id,kind:z.literal('question'),input_key:id,prompt:z.string().min(1).max(500),output_type:type})
]);
export const appDefinition=z.strictObject({id,goal:z.string().min(1).max(1000),inputs:z.record(id,type),steps:z.array(stage).min(1).max(40),result:id});
const read=(o,k)=>Object.hasOwn(o,k)?o[k]:undefined;
const fail=s=>{throw Error(s);};
const matches=(v,t)=>t==='array'?Array.isArray(v):t==='object'?!!v&&typeof v==='object'&&!Array.isArray(v):t==='number'?typeof v==='number'&&Number.isFinite(v):typeof v===(t==='text'?'string':t);
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(sorted(x))).digest('hex');
export function validateApp(definition){
 const d=appDefinition.parse(definition), seen=new Set();
 for(const s of d.steps){
  if(seen.has(s.id))fail('Duplicate stage ID');
  if(s.kind==='question'&&read(d.inputs,s.input_key)!==s.output_type)fail(`Question input type mismatch: ${s.id}`);
  if(s.kind==='tool')for(const r of Object.values(s.input))if(r.from==='step'?!seen.has(r.key):!read(d.inputs,r.key))fail(`Unknown or forward reference: ${r.key}`);
  seen.add(s.id);
 }
 if(!seen.has(d.result)||d.steps.at(-1).id!==d.result)fail('Result must be the final stage');
 return d;
}

export function createAppRuntime({directory,tools}){
 mkdirSync(directory,{recursive:true,mode:0o700});const db=new DatabaseSync(join(directory,'apps.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS app_runs(id TEXT PRIMARY KEY, record TEXT NOT NULL)');
 const get=id=>{const r=db.prepare('SELECT record FROM app_runs WHERE id=?').get(id);return r?JSON.parse(r.record):fail('Unknown run');};
 const put=r=>db.prepare('INSERT INTO app_runs VALUES(?,?) ON CONFLICT(id) DO UPDATE SET record=excluded.record').run(r.id,JSON.stringify(r));
 const present=r=>({run_id:r.id,revision:r.revision,definition_version:r.active,status:r.status,question:r.question,result:r.result,checkpoints:Object.keys(r.checkpoints)});
 const checkDefinition=d=>{validateApp(d);for(const s of d.steps)if(s.kind==='tool'){
  const t=read(tools,s.tool);if(!t?.version||typeof t.run!=='function')fail(`Missing tool adapter: ${s.tool}`);
 }};
 const checkInputs=(values,d)=>{for(const [k,v] of Object.entries(values))if(!matches(v,read(d.inputs,k)??'undeclared'))fail(`Invalid input: ${k}`);};
 // Adapters in this local SDK are synchronous, pure computations; this transaction
 // protects local checkpoints, not side effects in another process or provider.
 function update(id,rev,fn){db.exec('BEGIN IMMEDIATE');try{const r=get(id);if(r.revision!==rev)fail('Stale revision');fn(r);put(r);db.exec('COMMIT');return present(r);}catch(e){db.exec('ROLLBACK');throw e;}}
 function pending(r){r.status='ready';delete r.question;delete r.result;}
 function activate(r,index){const d=r.definitions[index];if(!d)fail('Unknown version');checkDefinition(d);checkInputs(r.inputs,d);r.active=index;pending(r);}
 return {
  start(definition,inputs={}){const d=validateApp(definition);checkDefinition(d);checkInputs(inputs,d);const r={id:randomUUID(),revision:1,active:0,definitions:[d],inputs,status:'ready',checkpoints:{},cache:{}};put(r);return present(r);},
  status(id){return present(get(id));},
  advance(id,rev){return update(id,rev,r=>{
   if(r.status==='completed'||r.status==='needs_input')return;
   const d=r.definitions[r.active], results={}, checkpoints={};
   for(const s of d.steps){
    let out;
    if(s.kind==='question'){
     out=read(r.inputs,s.input_key);
     if(out===undefined){r.status='needs_input';r.question={stage:s.id,input_key:s.input_key,prompt:s.prompt,type:s.output_type};r.checkpoints=checkpoints;r.revision++;return;}
    }else{
     const args=Object.fromEntries(Object.entries(s.input).map(([k,x])=>[k,read(x.from==='step'?results:r.inputs,x.key)]));
     if(Object.values(args).includes(undefined))fail(`Missing input for ${s.id}`);
     const tool=read(tools,s.tool), fingerprint=hash({stage:s,tool_version:tool.version,args});
     out=read(r.cache,fingerprint);
     if(out===undefined){out=tool.run(args);if(!matches(out,s.output_type))fail(`Output type mismatch for ${s.id}`);if(!JSON.stringify(out))fail('Expected JSON output');r.cache[fingerprint]=out;}
    }
    results[s.id]=out;checkpoints[s.id]=hash(out);
   }
   r.checkpoints=checkpoints;r.result=results[d.result];r.status='completed';r.revision++;
  });},
  answer(id,rev,value){return update(id,rev,r=>{if(r.status!=='needs_input'||!matches(value,r.question.type))fail('No matching pending question');r.inputs[r.question.input_key]=value;pending(r);r.revision++;});},
  revise(id,rev,definition){return update(id,rev,r=>{const d=validateApp(definition);if(d.id!==r.definitions[0].id)fail('App ID cannot change');checkDefinition(d);checkInputs(r.inputs,d);r.definitions.push(d);activate(r,r.definitions.length-1);r.revision++;});},
  restore(id,rev,version){return update(id,rev,r=>{activate(r,version);r.revision++;});},
  close(){db.close();}
 };
}

export function scaffoldApp(definition){
 const d=validateApp(definition);
 return {files:{'skill.json':JSON.stringify(d,null,2)+'\n','app.mjs':`import {readFileSync} from 'node:fs';\nimport {createAppRuntime} from 'windwalker-kernel/app-sdk';\nimport {tools} from './tools.mjs';\nconst skill=JSON.parse(readFileSync(new URL('./skill.json',import.meta.url)));\nexport const runtime=createAppRuntime({directory:'.windwalker-state',tools});\nexport const start=inputs=>runtime.start(skill,inputs);\n`},tool_ids:[...new Set(d.steps.filter(x=>x.kind==='tool').map(x=>x.tool))],next:'Implement the listed pure adapters in tools.mjs and bind the SDK status, answer and result to your UI.'};
}
