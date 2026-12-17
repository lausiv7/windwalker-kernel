// Existing application code: fixed entry point and reusable business functions.
export const records=[{name:'Support',hours:3},{name:'Delivery',hours:8},{name:'Design',hours:5}];
export function filterWork(rows, minimum){return rows.filter(x=>x.hours>=minimum);}
export function formatReport(rows, owner){return `${owner}\n${rows.map(x=>`${x.name}: ${x.hours}h`).join('\n')}`;}
export function legacyReport(rows){return formatReport(filterWork(rows,5),'Operations');}
