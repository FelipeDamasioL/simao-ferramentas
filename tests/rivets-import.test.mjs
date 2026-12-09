import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {setup,request,customer} from './helpers/shopping-db.mjs';
import {rivetsImportPlan} from '../lib/rivets-import.mjs';
import {publishRivets,splitRivets} from '../storefront/rivets-import-core.mjs';
import {validateProduct,detectImage} from '../lib/product-validation.mjs';
import plan from '../lib/imports/rebites-20261116.json' with {type:'json'};

test('prepared prices are master-only and each planned product has positive stock and a real image',async()=>{
 const env=setup(),c=await customer(env);
 assert.equal((await rivetsImportPlan(request('/api/admin/importar-rebites',undefined,{master:false}),env)).status,401);
 assert.equal((await rivetsImportPlan(request('/api/admin/importar-rebites',undefined,{cookie:c.cookie}),env)).status,403);
 const response=await rivetsImportPlan(request('/api/admin/importar-rebites',undefined,{master:true}),env);
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(await response.json(),plan);
 assert.equal(new Set(plan.products.map(r=>r.product.sku)).size,plan.products.length);
 for(const row of plan.products){
  const p=validateProduct(row.product,{categoryIds:new Set(['rebites'])});
  assert(p.stock>0);assert(p.imageIllustrative);
  assert(detectImage(fs.readFileSync(new URL('../storefront'+row.imageAsset,import.meta.url))));
 }
});

test('batch skips existing codes including removed items, uploads before create, and does not overwrite any product',async()=>{
 const rows=plan.products.slice(0,3),batch={...plan,products:rows};
 const existing=[{...rows[0].product,removedAt:1}];
 const calls=[],uploads=[];
 const result=await publishRivets(batch,{request:async(path,options)=>{
  calls.push({path,options});
  if(!options)return {products:existing,categories:[{id:'rebites'}]};
  assert.equal(options.method,'POST');assert.equal(path,'/api/admin/products');
  const p=JSON.parse(options.body);assert(p.imageUrl.startsWith('/media/products/'));
  return {product:{...p,id:crypto.randomUUID()}};
 },upload:async asset=>{uploads.push(asset);return '/media/products/11111111-1111-4111-8111-111111111111.png';}});
 assert.equal(result.created.length,2);assert.deepEqual(result.skipped,[rows[0].product.sku]);
 assert.equal(uploads.length,1);assert.equal(calls.filter(c=>c.options).length,2);
 assert.equal(splitRivets(batch,rows.map(r=>r.product)).pending.length,0);
});

test('failed image upload never creates a product and an expired session stops the batch',async()=>{
 const batch={...plan,products:plan.products.slice(0,1)};let writes=0;
 await assert.rejects(publishRivets(batch,{request:async(path,options)=>{if(options)writes++;return {products:[],categories:[{id:'rebites'}]};},upload:async()=>{throw Error('Foto indisponível');}}),/Foto indisponível/);
 assert.equal(writes,0);
 await assert.rejects(publishRivets(batch,{request:async()=>{throw Error('Sessão expirada');},upload:async()=>{writes++;}}),/Sessão expirada/);
 assert.equal(writes,0);
});
