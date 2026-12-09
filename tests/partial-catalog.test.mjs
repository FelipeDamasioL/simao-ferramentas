import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,product,request} from './helpers/shopping-db.mjs';
import {publicCatalogApi,pageCatalog,selectWithComponents,parseProductIds} from '../lib/public-catalog.mjs';
import {babiApi,conversationState} from '../lib/babi-api.mjs';
import {readCatalog,readSelectedProducts} from '../lib/catalog.mjs';
import {getPages} from '../src/pages.mjs';
import {toolboxKits} from '../storefront/toolbox-kits.mjs';
import {addQuoteItem,reconcileQuoteCart} from '../storefront/quote-cart.mjs';
import {createCatalogClient,savedCart} from '../storefront/catalog-client.mjs';
import {recommendationsApi} from '../lib/customer-shopping.mjs';

test('public catalog is bounded and paginates the complete live result, including server-rendered searches',async()=>{
 const env=setup();for(let i=0;i<53;i++)await product(env,{name:'Broca '+String(i).padStart(2,'0')});
 assert.equal((await publicCatalogApi(request('/api/catalog'),env)).status,409);
 const first=await (await publicCatalogApi(request('/api/catalog?pagina=1'),env)).json();assert.equal(first.products.length,24);assert.equal(first.pagination.total,53);assert.equal(first.pagination.pages,3);
 const last=await (await publicCatalogApi(request('/api/catalog?q=broca&pagina=3&ordem=name'),env)).json();assert.equal(last.products.length,5);assert.equal(last.products[0].name,'Broca 48');
 const suggestions=await (await publicCatalogApi(request('/api/catalog?q=broca&suggest=1'),env)).json();assert.equal(suggestions.products.length,5);assert.equal(suggestions.pagination.total,53);
 const catalog=await readCatalog(env.DB),page=getPages(catalog.products,{categories:catalog.categories,path:'/buscar/',searchParams:'?q=broca&pagina=3&ordem=name'})[0];
 assert(page.content.includes('Broca 48'));assert(!page.content.includes('Broca 01'));assert.equal(pageCatalog(catalog,page).products.length,5);
 assert.equal((await publicCatalogApi(request('/api/catalog?q='+('x'.repeat(201))),env)).status,400);
 assert.throws(()=>parseProductIds(Array.from({length:65},()=>crypto.randomUUID()).join(',')));
});

test('only requested visible IDs are read for stock checks; hidden prices and notes stay private',async()=>{
 const env=setup(),a=await product(env),b=await product(env);env.sqlite.prepare('UPDATE products SET price_cents=1234,review_notes=? WHERE id=?').run('internal-only',a);
 const sql=[],prepare=env.DB.prepare;env.DB.prepare=q=>{sql.push(q);return prepare(q);};
 const data=await (await publicCatalogApi(request('/api/catalog?ids='+a),env)).json();
 assert.deepEqual(data.requestedIds,[a]);assert.equal(data.products.length,1);assert.equal(data.products[0].id,a);assert.equal(data.products[0].price,null);assert(!JSON.stringify(data).includes('internal-only'));assert(!data.products.some(p=>p.id===b));assert(sql.filter(s=>s.includes('FROM products')).every(s=>s.includes(' IN (')));
 env.sqlite.prepare('UPDATE products SET stock=2 WHERE id=?').run(a);assert.equal((await readSelectedProducts(env.DB,[a])).products[0].stock,2);
 env.sqlite.prepare('UPDATE products SET active=0 WHERE id=?').run(a);assert.equal((await readSelectedProducts(env.DB,[a])).products.length,0);
 assert.equal((await publicCatalogApi(request('/api/catalog?ids=invalid'),env)).status,400);
});

test('page data omits the full catalog while keeping both kit variants and their shared stock dependencies',async()=>{
 const env=setup(),ids={};for(const sku of [...new Set(Object.values(toolboxKits).flatMap(k=>k.skus)),...Object.keys(toolboxKits)]){ids[sku]=await product(env,{stock:3});env.sqlite.prepare('UPDATE products SET sku=? WHERE id=?').run(sku,ids[sku]);}
 const unrelated=await product(env),catalog=await readCatalog(env.DB),kitId=ids['SIMAO-KIT-ESSENCIAL'];
 const page=getPages(catalog.products,{categories:catalog.categories,path:'/produto/'+kitId+'/'})[0],initial=pageCatalog(catalog,page);
 assert(!initial.products.some(p=>p.id===unrelated));assert(initial.products.some(p=>p.sku==='SIMAO-KIT-OFICINA'));assert(initial.products.some(p=>p.sku==='L2-5949'));
 const selected=await readSelectedProducts(env.DB,[kitId,ids['L2-5949']]);assert.equal(selected.products.length,11);
 assert.throws(()=>addQuoteItem({[kitId]:3},selected.products.find(p=>p.sku==='L2-5949'),1,selected.products),/compartilham/);
 const account=getPages(catalog.products,{path:'/acesso-master/'})[0];assert.equal(pageCatalog(catalog,account).products.length,0);
});

test('browser cache does not discard off-page cart or favorites and removes only confirmed missing IDs',async()=>{
 const env=setup(),a=await product(env),b=await product(env),catalog={products:[],settings:{}},calls=[];
 const client=createCatalogClient(catalog,{fetcher:async path=>{calls.push(path);return publicCatalogApi(request(path),env);}});
 const saved=savedCart({[a]:2,[b]:3,invalid:5});assert.deepEqual(saved,{[a]:2,[b]:3});
 await client.ensure([a,b]);assert.deepEqual(reconcileQuoteCart(saved,client.products),saved);assert.equal(calls.length,1);
 await client.ensure([a]);assert.equal(calls.length,1);
 env.sqlite.prepare('UPDATE products SET stock=1 WHERE id=?').run(a);env.sqlite.prepare('UPDATE products SET active=0 WHERE id=?').run(b);
 await client.ensure([a,b],{force:true});assert.deepEqual(reconcileQuoteCart(saved,client.products),{[a]:1});assert(!client.map.has(b));
 const keep=client.products;await client.query({q:'teste'});assert.equal(client.products,keep);assert(!calls.some(p=>p==='/api/catalog'));
});

test('Babi searches, compares and confirms using the server catalog without storing a conversation or adding a cart item',async()=>{
 const env=setup();await product(env,{name:'Chave Phillips 1/8',category:'manuais'});await product(env,{name:'Chave Phillips 1/4',category:'manuais'});
 const ask=(question,state)=>babiApi(request('/api/babi',{question,state}),env);
 let answer=await (await ask('Tem chave Phillips?')).json();assert.equal(answer.products.length,2);assert(answer.products.every(p=>p.price===null));
 answer=await (await ask('Compare os dois primeiros',answer.state)).json();assert.equal(answer.comparison.products.length,2);
 answer=await (await ask('Adicionar item 1',answer.state)).json();assert(answer.state.pendingAdd);assert(!answer.action);
 answer=await (await ask('sim',answer.state)).json();assert.equal(answer.action.type,'add');assert.equal(answer.state.pendingAdd,null);
 const repeated=await (await ask('sim',answer.state)).json();assert(!repeated.action);
 assert.equal((await babiApi(request('/api/babi',{question:'oi'},{origin:'https://evil.test'}),env)).status,403);
 assert.equal((await ask('x'.repeat(501))).status,400);assert.equal((await ask('oi',{results:'invalid'})).status,400);
 assert.throws(()=>conversationState(JSON.parse('{"guide":{"__proto__":{"x":1}}}')));
});

test('recommendations return the bounded products they reference, with guest context and without private details',async()=>{
 const env=setup(),id=await product(env);for(let i=0;i<25;i++)await product(env);
 const data=await (await recommendationsApi(request('/api/recommendations?favorites='+id),env)).json();
 assert(data.products.length<=20);assert(data.ids.every(id=>data.products.some(p=>p.id===id)));assert(data.products.every(p=>!('reviewNotes' in p)&&p.price===null));
});
