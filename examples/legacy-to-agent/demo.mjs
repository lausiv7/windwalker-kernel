import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {records,legacyReport} from './legacy.mjs';
import {definition,openConvertedApp} from './converted.mjs';

console.log('BEFORE · ≥5h and fixed owner\n'+legacyReport(records));
const directory=mkdtempSync(join(tmpdir(),'ww-legacy-'));
let runtime=openConvertedApp(directory);
try{
 const a=runtime.start(definition,{rows:records,minimum:7});
 const waiting=runtime.advance(a.run_id,a.revision);assert.equal(waiting.status,'needs_input');assert.equal(waiting.question.prompt,'Who owns this report?');
 console.log('\nPAUSED · '+waiting.question.prompt);
 runtime.close();runtime=openConvertedApp(directory);
 assert.deepEqual(runtime.status(a.run_id),waiting);
 const ready=runtime.answer(a.run_id,waiting.revision,'Mina');
 const done=runtime.advance(a.run_id,ready.revision);assert.equal(done.result,'Mina\nDelivery: 8h');
 const preset=runtime.start(definition,{rows:records,minimum:5,owner:'Operations'});
 assert.equal(runtime.advance(preset.run_id,preset.revision).result,legacyReport(records));
 console.log('\nAFTER · resumed with ≥7h and confirmed owner\n'+done.result);
}finally{runtime.close();}
