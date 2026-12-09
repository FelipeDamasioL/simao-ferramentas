import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {getPages} from './src/pages.mjs';
const pages=getPages();let checked=0;
for(const page of pages){
 const html=fs.readFileSync(path.join('storefront',page.path,'index.html'),'utf8');
 assert(!html.includes('nav-shortcuts'),'Duplicate top menu must be removed');
 assert(!html.includes('Para quem põe a mão na massa'),'Old benefits strip must be removed');
 assert(!html.includes('Fixação em todos os detalhes'),'Old benefits strip must be removed');
 assert(!html.includes('data-filter='),'Navigation must use real links');
 for(const [,url] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(url.startsWith('#')){assert.equal(url,'#conteudo');continue;}
  if(!url.startsWith('/'))continue;
  const pathname=url.split(/[?#]/)[0];
  if(pathname==='/signin-with-chatgpt'){checked++;continue;} // Authentication endpoint provided by the hosting platform.
  const target=path.join('storefront',pathname.endsWith('/')?pathname+'index.html':pathname);
  const frameworkRoute=path.join('app',pathname,'route.ts');
  assert(fs.existsSync(target)||fs.existsSync(frameworkRoute),`${page.path} contains missing target ${url}`);checked++;
 }
}
console.log(`${pages.length} páginas e ${checked} links/arquivos internos verificados.`);
