import {digest} from '../lib/account-crypto.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {masterIdentity,requireSameOrigin,readJson,ApiError} from '../lib/admin-security.mjs';
import {validateProduct,detectImage} from '../lib/product-validation.mjs';
import {saveProduct,readCatalog,changeProductRemoval} from '../lib/catalog.mjs';
import {adminApi} from '../lib/admin-api.mjs';
import {productCard} from '../storefront/ui.mjs';
import {productDetail} from '../storefront/product-detail.mjs';
import {createCategory,readCategories} from '../lib/categories.mjs';
import {getPages} from '../src/pages.mjs';
import {applyCategories} from '../src/category-navigation.mjs';
import {readCatalogSettings,updateCatalogSettings} from '../lib/catalog-settings.mjs';
import {validQuantity,lineTotal,minQuantity} from '../storefront/quantities.mjs';
const sample=()=>({sku:'PAR-001',name:'Parafuso teste',brand:'Acme',category:'parafusos',unit:'Caixa',description:'Descrição',priceCents:1290,comparePriceCents:1590,stock:10,active:true,imageUrl:'/assets/product-placeholder.svg'});

test('review notes stay private, survive ordinary edits and can be explicitly resolved',async()=>{
 const db=database(),reviewNotes='Loja 2: saldo original 46,5. Confirmar unidade.';
 let p=await saveProduct(db,'owner',validateProduct({...sample(),stock:null,reviewNotes}));
 assert.equal(p.reviewNotes,reviewNotes);assert.equal(p.stock,null);
 let settings=await readCatalogSettings(db);
 for(const showPrices of [false,true]){
  settings=await updateCatalogSettings(db,'owner',{showPrices,version:settings.version});
  const catalog=await readCatalog(db);assert(!('reviewNotes' in catalog.products[0]));assert(!JSON.stringify(catalog).includes('saldo original'));
 }
 p=await saveProduct(db,'owner',validateProduct({...sample(),version:p.version},{updating:true}),p.id);assert.equal(p.reviewNotes,reviewNotes);
 p=await saveProduct(db,'owner',validateProduct({...sample(),reviewNotes:'',version:p.version},{updating:true}),p.id);assert.equal(p.reviewNotes,'');
 for(const value of [null,1,{},'x'.repeat(4001)])assert.throws(()=>validateProduct({...sample(),reviewNotes:value}));
 const env={DB:db,MASTER_USER_ID:'owner'};
 for(const [user,status] of [[null,401],['visitor',403],['owner',200]]){
  const response=await adminApi(new Request('https://shop.test/api/admin/products',{headers:user==='owner'?{cookie:'__Host-simao_session='+ 'f'.repeat(64)}:user?{'oai-authenticated-user-id':user}:{}}),env,'list');assert.equal(response.status,status);
 }
});

test('global price visibility removes values from public data while preserving master prices',async()=>{
 const db=database(),p=await saveProduct(db,'owner',validateProduct(sample()));
 const settings=await readCatalogSettings(db);assert.equal(settings.showPrices,false);
 let catalog=await readCatalog(db),publicP=catalog.products[0];assert.equal(publicP.price,null);assert.equal(publicP.old,0);assert.equal(publicP.badge,'');assert.equal(publicP.inStock,false);
 for(const html of [productCard(publicP),productDetail(publicP),getPages(catalog.products,{path:'/produtos/',showPrices:false})[0].content]){assert(!html.includes('R$'));assert(html.includes('data-add='));assert(!html.includes('Menor preço'));}
 const actual=await db.prepare('SELECT price_cents,compare_price_cents FROM products WHERE id=?').bind(p.id).first();assert.equal(actual.price_cents,1290);assert.equal(actual.compare_price_cents,1590);
 let next=await updateCatalogSettings(db,'owner',{showPrices:true,version:settings.version});catalog=await readCatalog(db);assert.equal(catalog.products[0].price,1290);assert.equal(catalog.products[0].old,1590);
 for(const html of [productCard(catalog.products[0]),productDetail(catalog.products[0])]){assert(html.includes('R$'));assert(html.includes('data-add='));assert(html.includes('Adicionar ao orçamento'));}
 await assert.rejects(()=>updateCatalogSettings(db,'owner',{showPrices:false,version:settings.version}),e=>e.status===409);
 await updateCatalogSettings(db,'owner',{showPrices:false,version:next.version});assert.equal((await readCatalog(db)).products[0].price,null);
});

test('contact and legacy checkout retain both stores while cart collects quotation items',()=>{
 const cartPage=getPages([],{path:'/carrinho/',showPrices:false})[0];assert.equal(cartPage.type,'cart');assert(cartPage.content.includes('cart-items'));assert(!cartPage.content.includes('href="/finalizar/"'));
 for(const path of ['/atendimento/','/finalizar/']){
  const page=getPages([],{path})[0];assert.equal(page.type,'contact');
  for(const [number,phone,store] of [['556334154500','(63) 3415-4500','Loja 1 — Av. Cônego João Lima'],['556334152930','(63) 3415-2930','Loja 2 — Rua das Gaivotas']]){
   assert(page.content.includes('href="https://wa.me/'+number+'"'));assert(page.content.includes('WhatsApp da '+store+': '+phone));
  }
  assert(!page.content.includes('cart-items'));assert(!page.content.includes('href="/finalizar/"'));
 }
});
test('price controls enforce master authorization, same origin, boolean and version',async()=>{
 const db=database(),env={DB:db,MASTER_USER_ID:'owner'};
 const call=(user='owner',origin='https://shop.test',body={showPrices:true,version:0})=>adminApi(new Request('https://shop.test/api/admin/settings',{method:'PATCH',headers:{'Content-Type':'application/json',origin,...(user==='owner'?{cookie:'__Host-simao_session='+ 'f'.repeat(64)}:user?{'oai-authenticated-user-id':user}:{})},body:JSON.stringify(body)}),env,'update-settings');
 assert.equal((await call(null)).status,401);assert.equal((await call('visitor')).status,403);assert.equal((await call('owner','https://evil.test')).status,403);
 for(const body of [{showPrices:'false',version:0},{showPrices:true,version:0,role:'master'},{showPrices:true,version:-1}])assert.equal((await call('owner','https://shop.test',body)).status,400);
 assert.equal((await call()).status,200);assert.equal((await call()).status,409);
});
test('kg sales preserve fractions and charge 100g proportionally with a 100g minimum',async()=>{
 const db=database(),input=validateProduct({...sample(),saleUnit:'kg',priceCents:1500,stock:12.375});
 const p=await saveProduct(db,'owner',input);assert.equal(p.saleUnit,'kg');assert.equal(p.stock,12.375);assert.equal(minQuantity(p),0.1);
 assert.equal(lineTotal(p,0.1),150);assert.equal(lineTotal(p,0.5),750);assert.equal(lineTotal(p,1),1500);assert.equal(lineTotal(p,0.125),188);
 assert(validQuantity(0.125,p));assert(!validQuantity(0.099,p));assert(!validQuantity(0.1001,p));assert(!validQuantity(0.5,{saleUnit:'unit'}));
 for(const stock of [0.0001,-0.1,NaN,Infinity,'0.1'])assert.throws(()=>validateProduct({...sample(),saleUnit:'kg',stock}));
 const detail=productDetail(p);assert(detail.includes('min="0.1"'));assert(detail.includes('value="0.1"'));assert(detail.includes('step="0.001"'));assert(detail.includes('1,50'));assert(productCard(p).includes('/ kg'));
 const edited=await saveProduct(db,'owner',validateProduct({...input,stock:0.05,version:p.version},{updating:true}),p.id);assert.equal(edited.inStock,false);
});
function database(){
 const sqlite=new DatabaseSync(':memory:');const migrationDir=new URL('../drizzle/',import.meta.url);for(const file of fs.readdirSync(migrationDir).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync(new URL(file,migrationDir),'utf8'));
 sqlite.prepare('INSERT INTO master_credentials (id,password_hash,updated_at) VALUES (1,?,?)').run('test-master-hash',Date.now());sqlite.prepare("INSERT INTO account_sessions (token_hash,principal_id,kind,auth_version,expires_at,created_at) VALUES (?,?,'master',?,?,?)").run(digest('f'.repeat(64)),'master',digest('master-email-v1:test-master-hash:'),Date.now()+3600000,Date.now());function prepare(sql){let values=[];return {bind(...v){values=v;return this;},async first(){return sqlite.prepare(sql).get(...values)||null;},async all(){return {results:sqlite.prepare(sql).all(...values)};},run(){return {meta:{changes:Number(sqlite.prepare(sql).run(...values).changes)}};}};}
 return {prepare,async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(s=>s.run());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
}
test('master authorization fails closed for absent, other and unconfigured users',async()=>{
 for(const [id,env,status] of [[null,{MASTER_USER_ID:'owner'},401],['visitor',{MASTER_USER_ID:'owner'},403],['owner',{},503]]){
  const req=new Request('https://shop.test/api/admin/products',{headers:id?{'oai-authenticated-user-id':id}:{}});await assert.rejects(()=>masterIdentity(req,env),e=>e instanceof ApiError&&e.status===status);
 }
 await assert.rejects(()=>masterIdentity(new Request('https://shop.test',{headers:{'oai-authenticated-user-id':'owner'}}),{MASTER_USER_ID:'owner'}),e=>e.status===401);
});
test('writes require exact origin; unknown or privileged fields are rejected',async()=>{
 for(const origin of [null,'https://evil.test','https://shop.test.evil.test'])assert.throws(()=>requireSameOrigin(new Request('https://shop.test/api/admin/products',{headers:origin?{origin}:{}})));
 requireSameOrigin(new Request('https://shop.test/api/admin/products',{headers:{origin:'https://shop.test'}}));
 assert.throws(()=>validateProduct({...sample(),role:'master'}));
 await assert.rejects(()=>readJson(new Request('https://shop.test',{method:'POST',body:'x'.repeat(25000),headers:{'Content-Type':'application/json'}})),e=>e.status===413);
});
test('price, inventory and image inputs are constrained server-side',()=>{
 for(const priceCents of [-1,0,1.5,'100',NaN,Infinity,1000000001])assert.throws(()=>validateProduct({...sample(),priceCents}));
 for(const stock of [-1,1.5,'5',1000001])assert.throws(()=>validateProduct({...sample(),stock}));
 for(const imageUrl of ['javascript:alert(1)','https://evil.test/p.png','/media/../secret','/assets/evil.svg'])assert.throws(()=>validateProduct({...sample(),imageUrl}));
 assert.equal(detectImage(new TextEncoder().encode('<svg onload=alert(1)>')),null);
 assert.deepEqual(detectImage(Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0])),{type:'image/png',extension:'png'});
});
test('SQL persistence, price changes, stale edits and audit trail work together',async()=>{
 const db=database();assert.deepEqual((await readCatalog(db)).products,[]);
 const p=await saveProduct(db,'owner',validateProduct(sample()));assert.equal(p.price,1290);
 const newer=await saveProduct(db,'owner',validateProduct({...sample(),priceCents:1390,version:p.version},{updating:true}),p.id);assert.equal(newer.version,2);
 await assert.rejects(()=>saveProduct(db,'owner',validateProduct({...sample(),version:p.version},{updating:true}),p.id),e=>e.status===409);
 const history=await db.prepare('SELECT * FROM product_audit').all();assert.equal(history.results.length,2);
 assert.equal(JSON.parse(history.results[1].before_json).price,1290);assert.equal(JSON.parse(history.results[1].after_json).priceCents,1390);
 await assert.rejects(()=>saveProduct(db,'owner',validateProduct(sample())),e=>e.status===409);
 await saveProduct(db,'owner',validateProduct({...sample(),active:false,version:2},{updating:true}),p.id);
 const catalog=await readCatalog(db);assert.equal(catalog.mode,'live');assert.equal(catalog.products.length,0);
});
test('product content is escaped',async()=>{
 const db=database();
 const product=await saveProduct(db,'owner',validateProduct({...sample(),name:'<img src=x onerror=alert(1)>',description:'</p><script>alert(1)</script>'}));
 const card=productCard(product),detail=productDetail(product);assert(!card.includes('<img src=x'));assert(!detail.includes('<script>'));assert(card.includes('&lt;img'));
});
test('removal hides the last product without reviving demos; restore preserves data as hidden',async()=>{
 const db=database(),p=await saveProduct(db,'owner',validateProduct(sample()));
 const removed=await changeProductRemoval(db,'owner',p.id,p.version,true);
 assert.equal(removed.active,false);assert(removed.removedAt>0);assert.equal(removed.version,2);
 assert.deepEqual((await readCatalog(db)).products,[]);
 await assert.rejects(()=>saveProduct(db,'owner',validateProduct({...sample(),version:2},{updating:true}),p.id),e=>e.status===409);
 await assert.rejects(()=>changeProductRemoval(db,'owner',p.id,1,false),e=>e.status===409);
 await assert.rejects(()=>changeProductRemoval(db,'owner',p.id,2,true),e=>e.status===409);
 const restored=await changeProductRemoval(db,'owner',p.id,2,false);
 assert.equal(restored.removedAt,null);assert.equal(restored.active,false);assert.equal(restored.price,p.price);assert.equal(restored.stock,p.stock);assert.equal(restored.imageUrl,p.imageUrl);assert.equal(restored.version,3);
 assert.equal((await readCatalog(db)).products.length,0);
 await saveProduct(db,'owner',validateProduct({...sample(),version:3},{updating:true}),p.id);assert.equal((await readCatalog(db)).products.length,1);
 const history=(await db.prepare('SELECT * FROM product_audit ORDER BY rowid').all()).results;
 assert.deepEqual(history.map(r=>r.action),['created','removed','restored','updated']);assert.equal(JSON.parse(history[1].before_json).active,true);assert.equal(JSON.parse(history[2].after_json).active,false);
});
test('remove and restore API enforce master, origin and version without accepting extra fields',async()=>{
 const db=database(),p=await saveProduct(db,'owner',validateProduct(sample())),env={DB:db,MASTER_USER_ID:'owner'};
 const call=(action,id='owner',origin='https://shop.test',body={version:1})=>adminApi(new Request(`https://shop.test/api/admin/products/${p.id}`,{method:action==='remove'?'DELETE':'POST',headers:{'Content-Type':'application/json',...(id==='owner'?{cookie:'__Host-simao_session='+ 'f'.repeat(64)}:id?{'oai-authenticated-user-id':id}:{}),origin},body:JSON.stringify(body)}),env,action,p.id);
 for(const action of ['remove','restore']){assert.equal((await call(action,null)).status,401);assert.equal((await call(action,'visitor')).status,403);assert.equal((await call(action,'owner','https://evil.test')).status,403);assert.equal((await call(action,'owner','https://shop.test',{version:1,active:true})).status,400);}
 assert.equal((await readCatalog(db)).products.length,1);
 assert.equal((await call('remove')).status,200);assert.equal((await call('remove')).status,409);
 assert.equal((await call('restore','owner','https://shop.test',{version:2})).status,200);
 assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM product_audit').first()).count,3);
});

test('custom categories persist, appear in routes and accept product brands without changing prices',async()=>{
 const db=database(),category=await createCategory(db,'owner',{name:'Eletrodos',description:'Para soldagem'});
 const categories=await readCategories(db),categoryIds=new Set(categories.map(c=>c.id));
 const product=await saveProduct(db,'owner',validateProduct({...sample(),category:category.id,brand:'Welding'},{categoryIds}));
 assert.equal(product.categoryLabel,'Eletrodos');assert.equal(product.brand,'Welding');assert.equal(product.price,1290);
 const catalog=await readCatalog(db),pages=getPages(catalog.products,{categories:catalog.categories});
 assert(pages.find(p=>p.path==='/categorias/eletrodos/').content.includes('Parafuso teste'));
 assert(productDetail(product).includes('/categorias/eletrodos/'));assert(productCard(product).includes('Welding'));
 const {brand,...legacy}=sample();
 const updated=await saveProduct(db,'owner',validateProduct({...legacy,category:category.id,version:1},{updating:true,categoryIds}),product.id);
 assert.equal(updated.brand,'Welding');assert.equal(updated.price,1290);
 const audit=(await db.prepare('SELECT * FROM product_audit ORDER BY rowid').all()).results;
 assert.equal(JSON.parse(audit[1].before_json).brand,'Welding');assert.equal(JSON.parse(audit[1].after_json).brand,'Welding');
});
test('category creation rejects duplicates, reserved routes and unsafe fields; markup is escaped',async()=>{
 const db=database();await createCategory(db,'owner',{name:'Níveis'});
 for(const name of [' niveis ','NÍVEIS','Todos','Ofertas','Ferramentas elétricas','ferramentas-eletricas'])await assert.rejects(()=>createCategory(db,'owner',{name}),e=>e.status===409);
 await assert.rejects(()=>createCategory(db,'owner',{name:'Nova',createdBy:'another'}),e=>e.status===400);
 await assert.rejects(()=>createCategory(db,'owner',{name:'a'.repeat(61)}),e=>e.status===400);
 const c=await createCategory(db,'owner',{name:'<img src=x onerror=alert(1)>',description:'<script>alert(1)</script>'});
 const page=getPages([],{categories:[c]}).find(p=>p.path===c.url);
 assert(!page.content.includes('<img src=x'));assert(!page.content.includes('<script>'));assert(!applyCategories('{{CATEGORY_FOOTER}}',[c]).includes('<script>'));
 assert.throws(()=>validateProduct({...sample(),brand:'a'.repeat(81)}));assert.throws(()=>validateProduct({...sample(),brand:1}));
});
test('categories and products require master authorization and a valid saved category',async()=>{
 const db=database(),env={DB:db,MASTER_USER_ID:'owner'};
 const call=(action,user='owner',origin='https://shop.test',body={name:'Eletrodos'})=>adminApi(new Request('https://shop.test/api/admin/categories',{method:'POST',headers:{'Content-Type':'application/json',origin,...(user==='owner'?{cookie:'__Host-simao_session='+ 'f'.repeat(64)}:user?{'oai-authenticated-user-id':user}:{})},body:JSON.stringify(body)}),env,action);
 assert.equal((await call('create-category',null)).status,401);assert.equal((await call('create-category','visitor')).status,403);assert.equal((await call('create-category','owner','https://evil.test')).status,403);
 assert.equal((await call('create','owner','https://shop.test',{...sample(),category:'missing'})).status,400);
 assert.equal((await call('create-category')).status,201);assert.equal((await call('create-category')).status,409);
 assert.equal((await call('create','owner','https://shop.test',{...sample(),category:'eletrodos',brand:'Welding'})).status,201);
 assert.equal((await readCatalog(db)).products[0].categoryLabel,'Eletrodos');
});
