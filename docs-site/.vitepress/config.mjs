import {defineConfig} from 'vitepress';

export default defineConfig({
 base: process.env.WW_DOCS_BASE || '/s/agent-engine/',
 lang:'en',title:'WindWalker Agent Engine',description:'Turn a repeatable workflow in your existing app into an editable, resumable agent app.',
 srcExclude:['guide/migration.md','guide/pilot.md','guide/recipes.md','guide/runtime.md','guide/temporal.md'],
 themeConfig:{
  nav:[{text:'WindWalker',link:'https://ww.d-tok.com/'},{text:'Agent Engine',link:'/'},{text:'Docs',link:'/guide/'}],
  socialLinks:[{icon:'github',link:'https://github.com/lausiv7/windwalker-kernel'}],
  sidebar:{'/guide/':[{text:'Developer preview',items:[{text:'Contents',link:'/guide/'},{text:'Quickstart',link:'/guide/quickstart'}]}]},
  search:{provider:'local'},
  editLink:{pattern:'https://github.com/lausiv7/windwalker-kernel/edit/main/docs-site/:path'}
 }
});
