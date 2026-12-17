export const tools={
 normalize:{version:'1',run:({notes})=>notes.split('\n').map(s=>s.trim()).filter(Boolean).join('\n')},
 write_handoff:{version:'1',run:({notes,owner})=>`Handoff\n${notes}\nNext owner: ${owner}`},
 write_compact:{version:'1',run:({notes,owner})=>`${owner} — ${notes.replaceAll('\n',' / ')}`}
};
