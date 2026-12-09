import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setup,request,customer} from './helpers/shopping-db.mjs';
import {clampsImportPlan} from '../lib/clamps-import.mjs';
import {publishClamps} from '../storefront/clamps-import-core.mjs';
import {validateProduct,detectImage} from '../lib/product-validation.mjs';
import {categoryTree,flattenCategories} from '../storefront/category-tree.mjs';
import plan from '../lib/imports/abracadeiras-20261127.json' with {type:'json'};

test('clamp plan protects source prices behind the master session and contains only ready individual items',async()=>{
 const env=setup(),c=await customer(env);
 assert.equal((await clampsImportPlan(request('/api/admin/importar-abracadeiras'),env)).status,401);
 assert.equal((await clampsImportPlan(request('/api/admin/importar-abracadeiras',undefined,{cookie:c.cookie}),env)).status,403);
 const response=await clampsImportPlan(request('/api/admin/importar-abracadeiras',undefined,{master:true}),env);
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(await response.json(),plan);
 assert(plan.products.length>=3);
 assert.equal(new Set(plan.products.map(r=>r.product.sku)).size,plan.products.length);
 for(const row of plan.products){
  const p=validateProduct(row.product,{categoryIds:new Set(['abracadeiras'])});
  assert(p.stock>0);assert.equal(p.saleUnit,'unit');assert.match(p.name,/^Abraçadeira /);
  assert(!/\bABRAC\b|C\/100|100 peças|cardan/i.test(p.name));
  assert(detectImage(fs.readFileSync(new URL('../storefront'+row.imageAsset,import.meta.url))),p.name);
 }
 const branch=categoryTree([{id:'abracadeiras',name:'Abraçadeiras'}]).find(n=>n.id==='parafusos');
 assert(flattenCategories([branch]).some(n=>n.id==='abracadeiras'));
});

test('publishing preserves existing and removed SKUs and reuses an uploaded photo without mixing categories',async()=>{
 const rows=plan.products.slice(0,3),batch={...plan,products:rows},calls=[],uploads=[];
 const result=await publishClamps(batch,{request:async(path,options)=>{
  if(!options)return {products:[{...rows[0].product,removedAt:1}],categories:[]};
  calls.push(path);
  if(path==='/api/admin/categories')return {category:{id:'abracadeiras'}};
  assert.equal(path,'/api/admin/products');assert.equal(options.method,'POST');
  const p=JSON.parse(options.body);assert.equal(p.category,'abracadeiras');assert.match(p.imageUrl,/^\/media\/products\//);
  return {product:{...p,id:crypto.randomUUID()}};
 },upload:async asset=>{uploads.push(asset);return '/media/products/11111111-1111-4111-8111-111111111111.webp';}});
 assert.equal(result.created.length,2);assert.deepEqual(result.skipped,[rows[0].product.sku]);
 assert.equal(calls.filter(p=>p==='/api/admin/categories').length,1);
 assert.equal(uploads.length,new Set(rows.slice(1).map(r=>r.imageAsset)).size);
});

test('failed photo or session prevents creating an item and a retry skips earlier completed items',async()=>{
 const batch={...plan,products:plan.products.slice(0,2)};let writes=0;
 await assert.rejects(publishClamps(batch,{request:async(path,options)=>{if(options)writes++;return {products:[],categories:[{id:'abracadeiras'}]};},upload:async()=>{throw Error('Foto indisponível');}}),/Foto indisponível/);
 assert.equal(writes,0);
 await assert.rejects(publishClamps(batch,{request:async()=>{throw Error('Sessão expirada');},upload:async()=>{writes++;}}),/Sessão expirada/);
 assert.equal(writes,0);
 const saved=[];
 const requestBatch=async(path,options)=>{if(!options)return {products:saved,categories:[{id:'abracadeiras'}]};if(saved.length===1&&writes===1){writes++;throw Error('Falha temporária');}const p=JSON.parse(options.body);saved.push(p);writes++;return {product:{...p,id:crypto.randomUUID()}};};
 const upload=async()=>'/media/products/11111111-1111-4111-8111-111111111111.webp';
 await assert.rejects(publishClamps(batch,{request:requestBatch,upload}),/Falha temporária/);
 const retry=await publishClamps(batch,{request:requestBatch,upload});
 assert.equal(saved.length,2);assert.equal(retry.created.length,1);assert.deepEqual(retry.skipped,[batch.products[0].product.sku]);
});
