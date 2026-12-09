import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {productCard} from '../storefront/ui.mjs';
import {productDetail} from '../storefront/product-detail.mjs';
import {productUrl} from '../storefront/products.mjs';
import {getPages} from '../src/pages.mjs';
import {applyBusinessDetails} from '../src/business.mjs';
import {storeContacts} from '../storefront/store-contact.mjs';
const template=fs.readFileSync(new URL('../src/layout.html',import.meta.url),'utf8');
const product={id:'a-1',sku:'L2-23183',name:'Eletrodo 3,25 / 1/8" & aço + inox #308L',category:'eletrodos',categoryLabel:'Eletrodos',unit:'Unidade de venda sob consulta',description:'Descrição',active:true,removedAt:null,pricesHidden:true,price:null,old:0,imageUrl:'/assets/product-placeholder.svg',demo:false};
const other={...product,id:'b-2',sku:'OUTRO-2',name:'Outro produto'};
const urls=html=>[...html.matchAll(/href="(https:\/\/wa\.me\/[^\"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&')));
function assertProductMessages(html,p,count){
 const links=urls(html);assert.equal(links.length,count);
 for(const url of links){
  assert(storeContacts.some(store=>store.whatsapp===url.origin+url.pathname));
  const message=url.searchParams.get('text');assert(message.includes(p.name));assert(message.includes('Código: '+p.sku));
  assert(message.includes('https://simaoferramentas.com.br'+productUrl(p.id)));assert(!message.includes('R$'));
 }
}
test('catalog inquiry carries the selected product through the store choice to both WhatsApp messages',()=>{
 for(const p of [product,other]){
  const card=productCard(p),href=card.match(/class="add-button consult-button" href="([^"]+)"/)[1];
  const url=new URL(href,'https://simaoferramentas.com.br');
  const page=getPages([product,other],{path:url.pathname,searchParams:url.search,showPrices:false})[0];
  assert.equal(page.product,p.id);assert(page.content.includes('VOCÊ ESTÁ CONSULTANDO'));
  assertProductMessages(page.content,p,2);
  assertProductMessages(applyBusinessDetails(template,p),p,2);
 }
});
test('product details and their header/footer preserve the same product and public link',()=>{
 assertProductMessages(productDetail(product),product,2);
 const html=applyBusinessDetails(template,product);
 assertProductMessages(html,product,2);assert(html.includes('href="/atendimento/?produto=a-1"'));assert(!html.includes('href="/atendimento/"'));
});
test('general contact and unknown, inactive or removed products never reuse another product',()=>{
 const products=[product,{...other,id:'inactive',active:false},{...other,id:'removed',removedAt:1}];
 for(const searchParams of ['', '?produto=missing', '?produto=inactive', '?produto=removed','?produto=%22%3E%3Cscript%3E']){
  const page=getPages(products,{path:'/atendimento/',searchParams,showPrices:false})[0];
  assert.equal(page.product,undefined);assert(!page.content.includes('VOCÊ ESTÁ CONSULTANDO'));assert(!page.content.includes('<script>'));
  for(const url of urls(page.content))assert.equal(url.searchParams.get('text'),null);
 }
 assert(applyBusinessDetails(template).includes('href="/atendimento/"'));
});
test('product details never leak HTML through the contact summary or WhatsApp link',()=>{
 const p={...product,name:'A <script>alert(1)</script> " & B',sku:'CODE & " #'};
 const page=getPages([p],{path:'/atendimento/',searchParams:'?produto=a-1'})[0];
 assert(!page.content.includes('<script>'));assert(page.content.includes('&lt;script&gt;'));
 assertProductMessages(page.content,p,2);
});
