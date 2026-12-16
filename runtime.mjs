import {z} from 'zod';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';

const id=z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).refine(x=>!['__proto__','constructor','prototype'].includes(x));
const value=z.union([z.string().max(3000),z.number(),z.boolean()]);
const fields=z.record(id,value);
const typed=z.enum(['text','number','boolean','date']);
const manifest=z.strictObject({schema_version:z.literal(1),id,version:z.string().regex(/^\d+\.\d+\.\d+$/),fields:z.record(id,typed)});
const condition=z.strictObject({field:id,op:z.enum(['eq','changed','lte','gte','delta_abs_lte']),value:value.optional()});
const rule=z.strictObject({id,effect:z.enum(['accept','review']),all:z.array(condition).min(1).max(16)});
const choice=z.array(z.strictObject({entity_id:id,action:z.enum(['accept','keep','defer'])})).min(1).max(500);
const base={run_id:id,expected_revision:z.number().int().positive()};
const key={idempotency_key:z.string().min(1).max(128)};
export const runtimeTools={
 ww_plan:{...key,run_id:id.optional(),expected_revision:base.expected_revision.optional(),skill:manifest,goal:z.string().min(1).max(2000),master:z.array(z.strictObject({entity_id:id,fields})).min(1).max(500),sources:z.record(id,z.string().max(32000)),signals:z.array(z.strictObject({entity_id:id,patch:fields,source_id:id,quote:z.string().min(1).max(3000)})).max(1000),rules:z.array(rule).min(1).max(32)},
 ww_run:{...key,...base},ww_review:{...key,...base,decisions:choice,approval_ref:id},ww_finalize:{...key,...base},ww_status:{run_id:id}
};
const error=s=>{throw Error(s);};
const own=(o,k)=>Object.hasOwn(o,k);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const typeOk=(type,v)=>type==='date'?z.iso.date().safeParse(v).success:typeof v===(type==='text'?'string':type);
function validate(p){
 const ids=new Set(p.master.map(x=>x.entity_id));
 if(ids.size!==p.master.length||Object.keys(p.skill.fields).length<1||Object.keys(p.skill.fields).length>64||Object.keys(p.sources).length>50)error('Invalid manifest, sources or duplicate entity');
 const check=o=>{for(const [k,v] of Object.entries(o))if(!own(p.skill.fields,k)||!typeOk(p.skill.fields[k],v))error(`Undeclared or invalid field: ${k}`);};
 for(const e of p.master)check(e.fields);
 for(const s of p.signals){check(s.patch);if(!Object.keys(s.patch).length||!ids.has(s.entity_id)||!own(p.sources,s.source_id)||!p.sources[s.source_id].includes(s.quote))error('Invalid signal or ungrounded evidence');}
 if(new Set(p.rules.map(r=>r.id)).size!==p.rules.length)error('Duplicate rule ID');
 for(const r of p.rules)for(const c of r.all){const type=p.skill.fields[c.field];
  if(!own(p.skill.fields,c.field))error('Rule field is not declared');
  if(c.op==='changed'?c.value!==undefined:c.op==='delta_abs_lte'?type!=='number'||typeof c.value!=='number'||c.value<0:!typeOk(type,c.value))error('Invalid rule operand');
  if(['lte','gte'].includes(c.op)&&!['number','date'].includes(type))error('Ordered comparison requires number or date');
 }
}
function match(c,before,after){
 const a=before[c.field],b=after[c.field];if(b===undefined)return null;
 switch(c.op){case 'eq':return b===c.value;case 'changed':return a!==b;case 'lte':return b<=c.value;case 'gte':return b>=c.value;case 'delta_abs_lte':return a===undefined?null:Math.abs(b-a)<=c.value;}
}
function evaluate(p){
 const by=new Map();for(const s of p.signals){const group=by.get(s.entity_id)??[];group.push(s);by.set(s.entity_id,group);}
 return p.master.map(e=>{
  const group=by.get(e.entity_id)??[], candidate={...e.fields}, patch=new Map(), evidence=group.map(({source_id,quote})=>({source_id,quote}));
  const base={entity_id:e.entity_id,original:e.fields,evidence};
  if(!group.length)return {...base,status:'review',reason:'missing_signal'};
  for(const s of group)for(const [k,v] of Object.entries(s.patch)){if(patch.has(k)&&patch.get(k)!==v)return {...base,status:'review',reason:'conflict'};patch.set(k,v);candidate[k]=v;}
  const checks=p.rules.map(r=>({rule:r,results:r.all.map(c=>match(c,e.fields,candidate))}));
  const matched=checks.filter(x=>x.results.every(x=>x===true)).map(x=>x.rule);
  const uncertain=checks.some(x=>x.rule.effect==='review'&&!x.results.includes(false)&&x.results.includes(null));
  const pass=!uncertain&&!matched.some(r=>r.effect==='review')&&matched.some(r=>r.effect==='accept');
  return {...base,candidate,status:pass?'accepted':'review',rule_ids:matched.map(r=>r.id),...(pass?{resolved:candidate}:{reason:'policy_review'})};
 });
}

export function createRuntime(dir){
 mkdirSync(dir,{recursive:true,mode:0o700});const db=new DatabaseSync(join(dir,'runtime.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS calls(k TEXT PRIMARY KEY, h TEXT, output TEXT);');
 const read=i=>{const r=db.prepare('SELECT body FROM runs WHERE id=?').get(i);return r?JSON.parse(r.body):error('Unknown run');};
 const view=r=>({run_id:r.id,revision:r.revision,skill:r.input.skill.id,plan_hash:r.planHash,status:r.status,rows:r.rows,audit:r.audit,review_hash:r.status==='awaiting_review'?hash(r.rows):undefined,result:r.result});
 return {call(name,input){
 const p=z.strictObject(runtimeTools[name]).parse(input);
 if(name==='ww_status')return view(read(p.run_id));
 const k=`${name}:${p.run_id??'new'}:${p.idempotency_key}`, h=hash(p);db.exec('BEGIN IMMEDIATE');
 try{
  const cached=db.prepare('SELECT h,output FROM calls WHERE k=?').get(k);
  if(cached){if(cached.h!==h)error('Idempotency key reused with different request');db.exec('COMMIT');return JSON.parse(cached.output);}
  let r=p.run_id?read(p.run_id):null;
  if(r&&r.revision!==p.expected_revision)error('Stale revision');
  if(name==='ww_plan'){
   validate(p);const {run_id,expected_revision,idempotency_key,...data}=p;
   if(r&&r.input.skill.id!==data.skill.id)error('Cannot change skill of existing run');
   r={id:r?.id??randomUUID(),revision:r?.revision??0,input:data,planHash:hash(data),status:'planned',rows:[],audit:r?.audit??[]};
  }else if(name==='ww_run'){
   if(r.status!=='planned')error('Run requires a new plan');r.rows=evaluate(r.input);r.status=r.rows.some(x=>x.status==='review')?'awaiting_review':'ready';
  }else if(name==='ww_review'){
   if(r.status!=='awaiting_review')error('No pending review');
   const a=JSON.parse(readFileSync(join(dir,'approvals',`${p.approval_ref}.json`),'utf8'));
   if(a.run_id!==r.id||a.revision!==r.revision||a.plan_hash!==r.planHash||a.review_hash!==hash(r.rows)||!(Date.parse(a.expires_at)>Date.now())||hash(a.decisions)!==hash(p.decisions))error('Stale, expired or mismatched approval');
   if(new Set(p.decisions.map(x=>x.entity_id)).size!==p.decisions.length)error('Duplicate decisions');
   for(const d of p.decisions){const row=r.rows.find(x=>x.entity_id===d.entity_id);if(row?.status!=='review'||(d.action==='accept'&&!row.candidate))error('Decision not applicable');row.status=d.action==='defer'?'deferred':'accepted';if(d.action!=='defer')row.resolved=d.action==='keep'?row.original:row.candidate;}
   r.status=r.rows.some(x=>x.status==='review')?'awaiting_review':'ready';
  }else if(name==='ww_finalize'){
   if(r.status!=='ready')error('Unresolved review or already finalized');
   r.result={records:r.rows.filter(x=>x.status==='accepted').map(x=>({entity_id:x.entity_id,fields:x.resolved})),deferred:r.rows.filter(x=>x.status==='deferred').map(x=>x.entity_id)};r.status='finalized';
  }
  r.revision++;r.audit.push({revision:r.revision,event:name,plan_hash:r.planHash,...(name==='ww_review'?{approval_ref:p.approval_ref,decisions:p.decisions}:{})});
  const out=view(r);db.prepare('INSERT INTO runs VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(r.id,JSON.stringify(r));db.prepare('INSERT INTO calls VALUES (?,?,?)').run(k,h,JSON.stringify(out));db.exec('COMMIT');return out;
 }catch(e){db.exec('ROLLBACK');throw e;}
 },close:()=>db.close()};
}
