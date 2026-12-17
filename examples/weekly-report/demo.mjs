import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAppRuntime} from 'windwalker-kernel/app-sdk';

const calls={aggregate:0,summary:0,findContext:0,brief:0};
const tools={
 aggregate:{version:'1',run:({sales})=>{calls.aggregate++;return sales.map(({team,prior,current})=>({team,prior,current,drop:prior>0?(prior-current)/prior:0}));}},
 summary:{version:'1',run:({rows})=>{calls.summary++;return rows.map(x=>`${x.team}: ${x.current}`).join('\n');}},
 findContext:{version:'1',run:({rows,notes})=>{calls.findContext++;return rows.filter(x=>x.drop>=0.2).map(x=>({team:x.team,evidence:notes[x.team]??null}));}},
 brief:{version:'1',run:({context,answer})=>{calls.brief++;return context.map(x=>`${x.team}: ${x.evidence??answer}`).join('\n');}}
};
const input=key=>({from:'input',key}),step=key=>({from:'step',key});
const aggregate={id:'aggregate',kind:'tool',tool:'aggregate',input:{sales:input('sales')},output_type:'array'};
const base={id:'weekly-report',goal:'Summarize weekly sales',inputs:{sales:'array',notes:'object',owner_context:'text'},steps:[aggregate,{id:'summary',kind:'tool',tool:'summary',input:{rows:step('aggregate')},output_type:'text'}],result:'summary'};
// Snapshot of the structured change a host would propose for the request below.
export const changeRequest='For teams down 20% or more, look for the reason in team notes. If the affected team has no note, ask its owner before completing the report.';
const revised={...base,goal:changeRequest,steps:[aggregate,{id:'context',kind:'tool',tool:'findContext',input:{rows:step('aggregate'),notes:input('notes')},output_type:'array'},{id:'owner',kind:'question',input_key:'owner_context',prompt:'What happened on the Delivery team?',output_type:'text'},{id:'brief',kind:'tool',tool:'brief',input:{context:step('context'),answer:step('owner')},output_type:'text'}],result:'brief'};

const directory=mkdtempSync(join(tmpdir(),'ww-weekly-'));
let rt=createAppRuntime({directory,tools});
try{
 let r=rt.start(base,{sales:[{team:'Delivery',prior:100,current:70},{team:'Design',prior:100,current:95}],notes:{Design:'Campaign unchanged'}});
 r=rt.advance(r.run_id,r.revision);assert.equal(r.result,'Delivery: 70\nDesign: 95');
 console.log('FIRST REPORT\n'+r.result);
 r=rt.revise(r.run_id,r.revision,revised);r=rt.advance(r.run_id,r.revision);
 assert.equal(r.status,'needs_input');assert.deepEqual(calls,{aggregate:1,summary:1,findContext:1,brief:0});
 console.log('\nREVISED PLAN · '+r.question.prompt);
 rt.close();rt=createAppRuntime({directory,tools});assert.deepEqual(rt.status(r.run_id),r);
 r=rt.answer(r.run_id,r.revision,'Warehouse closure delayed shipments');r=rt.advance(r.run_id,r.revision);
 assert.equal(r.result,'Delivery: Warehouse closure delayed shipments');assert.deepEqual(calls,{aggregate:1,summary:1,findContext:1,brief:1});
 console.log('\nFINAL REPORT\n'+r.result+'\n\nAdapter calls: '+JSON.stringify(calls));
}finally{rt.close();}
