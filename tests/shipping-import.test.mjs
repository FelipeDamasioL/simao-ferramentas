import test from 'node:test';import assert from 'node:assert/strict';
import {setup,request,customer} from './helpers/shopping-db.mjs';
import profiles from '../lib/shipping-profiles.mjs';
import {shippingImportApi} from '../lib/shipping-import.mjs';
import {validateShipping} from '../lib/product-shipping.mjs';
test('all portfolio packaging fixtures have unique identities, explicit estimates, sources and valid selling units',()=>{
 assert.equal(profiles.length,26);assert.equal(new Set(profiles.map(p=>p.id)).size,profiles.length);
 for(const p of profiles){assert.deepEqual(validateShipping(p.shipping,{saleUnit:p.saleUnit}),p.shipping);if(p.shipping.mode==='carrier'){assert.equal(p.shipping.basis,'estimated');assert(p.shipping.sourceUrl.startsWith('https://'));assert(p.shipping.notes.length>50);assert.equal(p.saleUnit,'unit');}}
 assert.equal(profiles.filter(p=>p.shipping.packaging==='original').length,1);
});
test('master import is bounded, idempotent and cannot overwrite changed identity, manual packaging, price or stock',async()=>{
 const env=setup();for(const p of profiles.slice(0,25))env.sqlite.prepare('INSERT INTO products(id,sku,name,category,unit,description,price_cents,stock,sale_unit,active,last_change_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,1,?,?,?)').run(p.id,p.sku,p.name,'manuais',p.unit,'Descrição preservada',12345,9,p.saleUnit,'existing',1,1);
 env.sqlite.prepare('UPDATE products SET name=? WHERE id=?').run('Cadastro alterado',profiles[0].id);
 const measured={...profiles[1].shipping,basis:'measured',weightKg:1.111};env.sqlite.prepare('UPDATE products SET shipping_json=? WHERE id=?').run(JSON.stringify(measured),profiles[1].id);
 let r=await shippingImportApi(request('/api/admin/shipping/import',undefined,{master:true}),env);assert.equal((await r.json()).available,23);
 r=await shippingImportApi(request('/api/admin/shipping/import',{cursor:0},{master:true}),env);assert.equal(r.status,200);let d=await r.json();assert.equal(d.applied,23);assert.equal(d.cursor,25);
 const before=env.sqlite.prepare('SELECT * FROM products').all();r=await shippingImportApi(request('/api/admin/shipping/import',{cursor:0},{master:true}),env);assert.equal((await r.json()).applied,0);assert.deepEqual(env.sqlite.prepare('SELECT * FROM products').all(),before);
 for(const p of before){assert.equal(p.price_cents,12345);assert.equal(p.stock,9);assert.equal(p.updated_at,1);assert.equal(p.description,'Descrição preservada');}
 assert.deepEqual(JSON.parse(before.find(p=>p.id===profiles[1].id).shipping_json),measured);
 const audits=env.sqlite.prepare('SELECT detail_json FROM management_audit').all();assert.equal(JSON.parse(audits[0].detail_json).applied,23);
});
test('shipping dataset and import require master and writes require same origin with no arbitrary supplied profiles',async()=>{
 const env=setup(),c=await customer(env);
 for(const [opts,status] of [[{},401],[{cookie:c.cookie},403]]){assert.equal((await shippingImportApi(request('/api/admin/shipping/import',undefined,opts),env)).status,status);assert.equal((await shippingImportApi(request('/api/admin/shipping/import',{cursor:0},opts),env)).status,status);}
 assert.equal((await shippingImportApi(request('/api/admin/shipping/import',{cursor:0},{master:true,origin:'https://evil.test'}),env)).status,403);
 for(const body of [{cursor:-1},{cursor:profiles.length},{cursor:0,profiles:[]},{cursor:'.5'}])assert.equal((await shippingImportApi(request('/api/admin/shipping/import',body,{master:true}),env)).status,400);
});
