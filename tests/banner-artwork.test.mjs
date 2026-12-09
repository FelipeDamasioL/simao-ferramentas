import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,request} from './helpers/shopping-db.mjs';
import {readMarketing,defaultMarketing,marketingApi,validateRule} from '../lib/marketing.mjs';
import {readCatalog} from '../lib/catalog.mjs';
import {managedBanners} from '../src/managed-banners.mjs';

const rain=defaultMarketing.find(r=>r.id==='default-capas-chuva-banner');

test('rain artwork appears once, can be edited and stays paused after catalog reload',async()=>{
 const env=setup();
 assert.equal((await readMarketing(env.DB)).filter(r=>r.id===rain.id).length,1);
 assert.equal((await readCatalog(env.DB)).banners.filter(b=>b.id===rain.id).length,1);
 const save=async(data,version)=>marketingApi(request('/api/admin/marketing',{id:rain.id,kind:'banner',version,data},{master:true}),env);
 let response=await save({...rain.data,position:4},0);
 assert.equal(response.status,200);
 const saved=await response.json();assert.equal(saved.rule.data.imageOnly,false);
 response=await save({...saved.rule.data,active:false},saved.rule.version);
 assert.equal(response.status,200);
 assert(!(await readCatalog(env.DB)).banners.some(b=>b.id===rain.id));
 assert.equal((await readMarketing(env.DB)).filter(r=>r.id===rain.id).length,1);
});

test('artwork uses mobile source, a working contact link and no duplicated visible text; CSM keeps its layout',()=>{
 const mixer=defaultMarketing.find(r=>r.id==='default-csm-banner');
 const artworkData={...rain.data,imageOnly:true,imageUrl:'/assets/hero-capas-chuva-desktop.webp',mobileImageUrl:'/assets/hero-capas-chuva-mobile.webp'};
 const html=managedBanners([artworkData,mixer.data],[]);
 const [artwork,standard]=html.split('</article>');
 assert.match(artwork,/<h1 class="sr-only">Capas de chuva e de motoqueiro\.<\/h1>/);
 assert.match(artwork,/<a class="managed-artwork" href="\/atendimento\/">/);
 assert.match(artwork,/<source media="\(max-width:700px\)" srcset="\/assets\/hero-capas-chuva-mobile\.webp">/);
 assert.match(artwork,/alt="Capas de chuva e de motoqueiro\. Plastcor · Pantaneiro · Pioneira Fale com a nossa equipe/);
 assert(!artwork.includes('managed-banner-content'));
 assert.match(standard,/aria-hidden="true" inert/);
 assert.match(standard,/<div class="managed-banner-content">/);
 assert.match(standard,/Quero essa oferta/);
 assert.match(html,/managed-slides--with-text/);
 assert.match(html,/managed-slide--artwork/);
 assert.equal((html.match(/data-banner-to="/g)||[]).length,2);
 assert.match(html,/data-banner-play/);
 assert(!html.includes('data-banner-next'));
 assert(!html.includes('data-banner-prev'));
});

test('artwork validation keeps uploaded media restrictions and rejects invalid rendering flags',()=>{
 assert.equal(validateRule('banner',rain.data).imageOnly,false);
 assert.equal(validateRule('banner',{...rain.data,imageOnly:true}).imageOnly,true);
 assert.equal(validateRule('banner',defaultMarketing[0].data).imageOnly,false);
 assert.throws(()=>validateRule('banner',{...rain.data,imageOnly:'true'}));
 assert.throws(()=>validateRule('banner',{...rain.data,imageUrl:'/assets/not-a-banner.svg'}));
 assert.throws(()=>validateRule('banner',{...rain.data,mobileImageUrl:'https://evil.test/ad.webp'}));
 assert.throws(()=>validateRule('banner',{...rain.data,href:'//evil.test'}));
});

test('rain banner has native text and a real button over the scene, preserving the shared carousel',()=>{
 const mixer=defaultMarketing.find(r=>r.id==='default-csm-banner');
 const html=managedBanners([rain.data,mixer.data],[]);
 const first=html.split('</article>')[0];
 assert.match(first,/managed-banner--rain/);
 assert.match(first,/<h1>Capas de chuva<span>e de motoqueiro\.<\/span><\/h1>/);
 assert.match(first,/PRONTO PARA A CHUVA/);
 assert.match(first,/<a class="button primary" href="\/atendimento\/">Fale com a nossa equipe/);
 assert.match(first,/hero-capas-chuva-scene-mobile\.webp/);
 assert(!first.includes('managed-artwork'));
 assert.match(html,/managed-slides--with-text/);
 assert.match(html,/data-banner-play/);
});

test('bundled artwork upgrade preserves saved pause and copy, while custom photos remain unchanged',async()=>{
 const env=setup();
 const data={...rain.data,imageOnly:true,imageUrl:'/assets/hero-capas-chuva-desktop.webp',mobileImageUrl:'/assets/hero-capas-chuva-mobile.webp',active:false,title:'Título editado pelo master',position:7};
 const response=await marketingApi(request('/api/admin/marketing',{id:rain.id,kind:'banner',version:0,data},{master:true}),env);
 assert.equal(response.status,200);
 let stored=(await readMarketing(env.DB)).find(r=>r.id===rain.id);
 assert.equal(stored.data.active,false);assert.equal(stored.data.title,data.title);assert.equal(stored.data.position,7);assert.equal(stored.data.imageOnly,false);assert.equal(stored.version,1);
 assert.equal(stored.data.imageUrl,rain.data.imageUrl);
 assert(!(await readCatalog(env.DB)).banners.some(b=>b.id===rain.id));
 const custom={...data,imageUrl:'/media/products/11111111-1111-4111-8111-111111111111.webp'};
 await env.DB.prepare('UPDATE marketing_rules SET data_json=? WHERE id=?').bind(JSON.stringify(custom),rain.id).run();
 stored=(await readMarketing(env.DB)).find(r=>r.id===rain.id);assert.deepEqual(stored.data,custom);
});

test('rain banner describes only published sizes with positive stock and keeps motorcycle availability on request',()=>{
 const cap=(name,stock,extra={})=>({name,brand:'Plastcor',stock,...extra});
 const products=[cap('Capa de chuva amarela tam. g Plastcor',41),cap('Capa de chuva amarela tam. gg Plastcor',32),cap('Capa de chuva cristal g Plastcor',19),cap('Capa de chuva amarela P',0),cap('Capa de chuva amarela M',2,{active:false}),cap('Capa de chuva amarela P',5,{removedAt:1}),cap('Capa de chuva amarela M',4,{brand:'Outra'})];
 const html=managedBanners([rain.data],products);
 assert.match(html,/Amarela: G e GG · Cristal: G/);
 assert.match(html,/Linha motoqueiro<\/dt><dd>Consulte modelos e tamanhos para você\./);
 assert.match(html,/Nossa equipe ajuda você a escolher\./);
 const empty=managedBanners([rain.data],products.map(p=>({...p,stock:0})));
 assert(!empty.includes('Amarela: G'));
 assert.match(empty,/Consulte cores e tamanhos com a equipe\./);
});
