import test from 'node:test';
import assert from 'node:assert/strict';
import {toolboxKits,resolveToolboxKits,kitCartConflict} from '../storefront/toolbox-kits.mjs';
import {addQuoteItem,quoteMessage} from '../storefront/quote-cart.mjs';
import {productDetail} from '../storefront/product-detail.mjs';
import {setup,request,product} from './helpers/shopping-db.mjs';
import {readCatalog} from '../lib/catalog.mjs';
import {quoteApi} from '../lib/quote-api.mjs';
const essential='SIMAO-KIT-ESSENCIAL',complete='SIMAO-KIT-OFICINA';
function fixture(){return [...new Set(Object.values(toolboxKits).flatMap(k=>k.skus))].map(sku=>({id:sku,sku,name:'Componente '+sku,active:true,stock:sku==='L2-5949'?9:sku==='L2-217971'?4:20,price:990,saleUnit:'unit',imageUrl:'/assets/product-placeholder.svg'})).concat([essential,complete].map(sku=>({id:sku,sku,name:sku,active:true,stock:null,price:null,pricesHidden:true,unit:'Kit',saleUnit:'unit',description:'Kit de teste',imageUrl:'/assets/product-placeholder.svg'})));}
test('kit quantities follow limiting components; missing, hidden, removed or unknown stock fail closed',()=>{
 const base=fixture(),resolved=resolveToolboxKits(base),a=resolved.find(p=>p.sku===essential),b=resolved.find(p=>p.sku===complete);
 assert.equal(a.stock,9);assert.equal(b.stock,4);assert.equal(a.kitItems.length,10);assert.equal(b.kitItems.length,18);
 assert.equal(base.find(p=>p.sku===essential).stock,null);assert.equal(resolved[0],base[0]);
 for(const patch of [{stock:0},{stock:null},{active:false},{removedAt:1}])assert.equal(resolveToolboxKits(base.map(p=>p.sku==='L2-5949'?{...p,...patch}:p)).find(p=>p.sku===essential).stock,0);
 assert.equal(resolveToolboxKits(base.filter(p=>p.sku!=='L2-13132')).find(p=>p.sku===essential).stock,0);
 assert(!JSON.stringify(a.kitItems).includes('price'));
});
test('two kits and loose tools share the same component allowance',()=>{
 const products=resolveToolboxKits(fixture()),a=products.find(p=>p.sku===essential),b=products.find(p=>p.sku===complete),loose=products.find(p=>p.sku==='L2-5949');
 assert.equal(kitCartConflict({[a.id]:5,[b.id]:4},products),null);
 assert.equal(kitCartConflict({[a.id]:6,[b.id]:4},products).sku,loose.sku);
 assert.throws(()=>addQuoteItem({[a.id]:9},loose,1,products),/compartilham/);
 assert.throws(()=>addQuoteItem({[loose.id]:9},a,1,products),/compartilham/);
});
test('kit page shows components and quote multiplies each included quantity without exposing private prices',()=>{
 const products=resolveToolboxKits(fixture()),a=products.find(p=>p.sku===essential),html=productDetail(a),message=quoteMessage({[a.id]:2},[a]);
 assert.equal((html.match(/class="toolbox-component"/g)||[]).length,10);assert(html.includes('data-add="'+a.id+'"'));assert(!html.includes('R$'));
 assert(message.includes('cada unidade = 1 kit'));assert(message.includes('Conteúdo para 2 kits'));assert(message.includes('2 × Componente L2-5949'));assert(!message.includes('R$'));
});
test('toolbox preview presentation selects the correct kit and never offers a hidden variant',()=>{
 const products=resolveToolboxKits(fixture());
 for(const sku of [essential,complete]){
  const p=products.find(v=>v.sku===sku),html=productDetail(p,{products});
  assert(html.includes('data-toolbox-product="'+p.id+'"'));
  assert(html.includes('data-toolbox-variant="'+p.id+'" href="/produto/'+p.id+'/" aria-current="true"'));
  assert(html.includes('data-add="'+p.id+'"'));
  assert(html.includes('max="'+p.stock+'"'));
  assert.equal((html.match(/class="toolbox-component"/g)||[]).length,p.kitItems.length);
  assert(html.includes('Qual caixa combina com o seu trabalho?'));
  assert(!html.includes('R$'));
 }
 const p=products.find(v=>v.sku===essential),hidden=products.map(v=>v.sku===complete?{...v,active:false}:v);
 assert(!productDetail(p,{products:hidden}).includes('data-toolbox-variant="'+complete+'"'));
 assert(!productDetail({...p,stock:0},{products}).includes('data-add="'+p.id+'"'));
});
async function seeded(){const env=setup(),ids=new Map();for(const p of fixture()){const id=await product(env,{stock:p.stock,name:p.name});await env.DB.prepare('UPDATE products SET sku=?,unit=?,price_cents=? WHERE id=?').bind(p.sku,p.unit||'Unidade',p.price,id).run();ids.set(p.sku,id);}return {env,ids};}
test('server derives kits from live component rows and rejects shared shortages before issuing a quote',async()=>{
 const {env,ids}=await seeded();const catalog=await readCatalog(env.DB);
 assert.equal(catalog.products.find(p=>p.sku===essential).stock,9);assert.equal(catalog.products.find(p=>p.sku===essential).price,null);
 const send=async items=>quoteApi(request('/api/quote',{items:items.map(([sku,quantity])=>({productId:ids.get(sku),quantity})),couponCode:'',storeIndex:1,preview:true}),env);
 assert.equal((await send([[essential,5],[complete,4]])).status,200);
 const combined=await send([[essential,6],[complete,4]]);assert.equal(combined.status,409);assert.match((await combined.json()).error,/compartilham/);
 assert.equal((await send([[essential,9],['L2-5949',1]])).status,409);
 await env.DB.prepare('UPDATE products SET stock=0 WHERE id=?').bind(ids.get('L2-13132')).run();
 assert.equal((await send([[essential,1]])).status,409);assert.equal((await readCatalog(env.DB)).products.find(p=>p.sku===essential).stock,0);
});
