import {createHash,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';

export const rules = z.object({cutoff:z.string().date(),quantityTolerance:z.number().int().min(0).max(999999),allowPartial:z.boolean()}).strict();
export const decisions=z.array(z.object({id:z.string(),action:z.enum(['accept','keep','defer'])}).strict()).min(1);
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fail=x=>{throw Error(x);};
const validId=x=>/^[A-Za-z0-9_-]{1,64}$/.test(x);
const qty=x=>typeof x==='string'&&/^\d{1,9}$/.test(x)?Number(x):Number.isInteger(x)&&x>=0&&x<=999999999?x:fail('Invalid quantity');
const date=x=>z.string().date().parse(x);
const reply=z.object({id:z.string(),qty:z.number().int().min(0).max(999999999),date:z.string().date(),evidence:z.string().min(1).max(3000)}).strict();
function parseOrders(csv){
 const [header,...lines]=csv.trim().split(/\r?\n/);
 if(header!=='id,qty,date'||!lines.length||lines.length>10000)fail('Expected id,qty,date CSV (unquoted)');
 const seen=new Set();
 return lines.map(l=>{const [id,n,d,...rest]=l.split(',');if(rest.length||!validId(id)||seen.has(id))fail('Invalid or duplicate order ID');seen.add(id);return {id,qty:qty(n),date:date(d)};});
}
export function reconcile(batch){
 return batch.orders.map(o=>{
  const rs=batch.replies.filter(r=>r.id===o.id), unique=new Map(rs.map(r=>[`${r.qty}/${r.date}`,r]));
  if(!rs.length)return {id:o.id,status:'missing'};
  if(unique.size!==1)return {id:o.id,status:'review',reason:'conflict',evidence:rs.map(r=>r.evidence)};
  const p=rs[0], r=batch.rules;
  if(p.date>r.cutoff||Math.abs(o.qty-p.qty)>r.quantityTolerance||(!r.allowPartial&&p.qty<o.qty))return {id:o.id,status:'review',reason:'rule',proposal:p};
  return {id:o.id,status:'confirmed',qty:p.qty,date:p.date};
 });
}
export function openStore(dir){
 mkdirSync(dir,{recursive:true,mode:0o700});
 const db=new DatabaseSync(join(dir,'kernel.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS batches(id TEXT PRIMARY KEY, body TEXT); CREATE TABLE IF NOT EXISTS calls(key TEXT PRIMARY KEY, hash TEXT, result TEXT);');
 const get=id=>JSON.parse(db.prepare('SELECT body FROM batches WHERE id=?').get(id)?.body??'null')??fail('Unknown batch');
 const put=b=>db.prepare('INSERT INTO batches VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(b.id,JSON.stringify(b));
 function once(tool,params,fn){
  const {idempotency_key:key}=params,h=digest(params);
  db.exec('BEGIN IMMEDIATE');
  try{const prev=db.prepare('SELECT hash,result FROM calls WHERE key=?').get(`${tool}:${key}`);
   if(prev&&prev.hash!==h)fail('Idempotency key reused with different request');
   const out=prev?JSON.parse(prev.result):fn();
   if(!prev)db.prepare('INSERT INTO calls VALUES (?,?,?)').run(`${tool}:${key}`,h,JSON.stringify(out));
   db.exec('COMMIT');return out;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 const checked=p=>{const b=get(p.batch_id);if(b.revision!==p.expected_revision)fail('Stale revision');return b;};
 const summary=b=>({batch_id:b.id,revision:b.revision,status:b.status,rows:b.results??[]});
 function invoke(name,p){return once(name,p,()=>{
  if(name==='ingest_and_propose_rules'){
   const orders=parseOrders(p.csv),replies=z.array(reply).max(3000).parse(p.replies), ids=new Set(orders.map(o=>o.id));
   if(replies.some(r=>!ids.has(r.id)||!p.raw_messages_text.includes(r.evidence)))fail('Invalid order ID or evidence not found in source');
   const prior=p.batch_id?checked(p):null;
   const b={id:prior?.id??randomUUID(),revision:(prior?.revision??0)+1,status:'draft',orders,replies,rules:rules.parse(p.proposed_rules),goal:p.user_goal};
   put(b);return {...summary(b),order_count:orders.length,proposed_rules:b.rules};
  }
  const b=checked(p);
  if(name==='run_reconciliation'){
   if(b.status!=='draft')fail('Revise inputs before running again');
   b.rules=rules.parse(p.rules_json);b.results=reconcile(b);b.status=b.results.some(r=>r.status==='review'||r.status==='missing')?'awaiting_review':'ready';
  }else if(name==='resolve_exceptions'){
   if(b.status!=='awaiting_review')fail('Batch is not awaiting review');
   const plan=decisions.parse(p.decisions);if(new Set(plan.map(d=>d.id)).size!==plan.length)fail('Duplicate decision');
   const file=join(dir,'approvals',`${p.approval_ref}.json`);
   const a=JSON.parse(readFileSync(file,'utf8'));
   if(a.batch_id!==b.id||a.revision!==b.revision||!Number.isFinite(Date.parse(a.expires_at))||Date.parse(a.expires_at)<=Date.now()||digest(a.decisions)!==digest(plan))fail('Approval is expired or does not match');
   for(const d of plan){const r=b.results.find(x=>x.id===d.id), o=b.orders.find(x=>x.id===d.id);if(!r||!['review','missing'].includes(r.status))fail('Cannot decide this row');
    if(d.action==='defer')Object.assign(r,{status:'deferred'});else if(d.action==='keep')Object.assign(r,{status:'confirmed',qty:o.qty,date:o.date});else {if(!r.proposal)fail('No unambiguous proposal');Object.assign(r,{status:'confirmed',qty:r.proposal.qty,date:r.proposal.date});}}
   b.approval=p.approval_ref;b.status=b.results.some(r=>['review','missing'].includes(r.status))?'awaiting_review':'ready';
  }else if(name==='finalize_and_publish_portals'){
   if(p.publish_links)fail('Remote portals are not part of Local v0');
   if(b.status!=='ready')fail('Batch is not ready');
   const output=join(dir,`${b.id}-r${b.revision}.csv`);
   const csv='id,qty,date\n'+b.results.filter(x=>x.status==='confirmed').map(x=>`${x.id},${x.qty},${x.date}\n`).join('');
   writeFileSync(`${output}.tmp`,csv,{mode:0o600});renameSync(`${output}.tmp`,output);b.output=output;b.status='finalized';
  }else fail('Unknown tool');
  b.revision++;put(b);return {...summary(b),...(b.output?{saved_file_path:b.output}:{})};
 });}
 return {invoke,get:id=>summary(get(id)),close:()=>db.close()};
}
