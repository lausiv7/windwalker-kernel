import {createAppRuntime} from 'windwalker-kernel/app-sdk';
import {filterWork,formatReport} from './legacy.mjs';

// The existing functions become adapters. The application still owns their inputs and UI.
const tools={filterWork:{version:'1',run:({rows,minimum})=>filterWork(rows,minimum)},formatReport:{version:'1',run:({rows,owner})=>formatReport(rows,owner)}};
const input=key=>({from:'input',key}), step=key=>({from:'step',key});
export const definition={id:'legacy-report',goal:'Finish a report using the requested minimum and responsible owner',inputs:{rows:'array',minimum:'number',owner:'text'},steps:[
 {id:'filter',kind:'tool',tool:'filterWork',input:{rows:input('rows'),minimum:input('minimum')},output_type:'array'},
 {id:'owner',kind:'question',input_key:'owner',prompt:'Who owns this report?',output_type:'text'},
 {id:'report',kind:'tool',tool:'formatReport',input:{rows:step('filter'),owner:step('owner')},output_type:'text'}
],result:'report'};

export function openConvertedApp(directory){return createAppRuntime({directory,tools});}
