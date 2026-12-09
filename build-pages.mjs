import fs from 'node:fs';
import {applyCategories} from './src/category-navigation.mjs';
import {applyBusinessDetails} from './src/business.mjs';
import path from 'node:path';
import {getPages} from './src/pages.mjs';
import {escapeHtml} from './storefront/ui.mjs';
const template=applyCategories(applyBusinessDetails(fs.readFileSync('src/layout.html','utf8')));
const pages=getPages();
for(const page of pages){
 const html=template.replace('{{TITLE}}',escapeHtml(page.title)).replace('{{PAGE}}',page.type).replace('{{CATEGORY}}',page.category??'').replace('{{PRODUCT}}',page.product??'').replace('{{CONTENT}}',page.content);
 const destination=path.join('storefront',page.path,'index.html');
 fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,html);
}
fs.writeFileSync('storefront/404.html',template.replace('{{TITLE}}','Página não encontrada').replace('{{PAGE}}','404').replace('{{CATEGORY}}','').replace('{{PRODUCT}}','').replace('{{CONTENT}}','<section class="container checkout-preview"><span class="eyebrow">SIMÃO FERRAMENTAS</span><h1>Página não encontrada</h1><p>Esta página não está no nosso catálogo.</p><a class="button primary" href="/produtos/">Explorar produtos</a></section>'));
console.log(`${pages.length} páginas geradas com endereços próprios.`);
