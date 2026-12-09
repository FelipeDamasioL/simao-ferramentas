import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,request,product,customer} from './helpers/shopping-db.mjs';
import {validateShipping} from '../lib/product-shipping.mjs';
import {encryptToken,decryptToken,readShippingConfig,writeShippingConfig,shippingDefaults} from '../lib/shipping-config.mjs';
import {shippingQuoteApi,adminShippingApi,shippingStatus,resolveShippingSelection,shippingProducts} from '../lib/shipping-api.mjs';
import {calculateSuperfrete,normalizeRates} from '../lib/superfrete.mjs';
import {quoteApi} from '../lib/quote-api.mjs';
import {publicProduct} from '../lib/catalog-settings.mjs';
import {saveProduct} from '../lib/catalog.mjs';
import {validateProduct} from '../lib/product-validation.mjs';
const token='TEST_ONLY_SUPERFRETE_TOKEN_NOT_REAL',settings={...shippingDefaults,environment:'production',contactEmail:'shipping@example.test'};
const parcel={mode:'carrier',weightKg:.4,lengthCm:30,widthCm:10,heightCm:5,basis:'estimated',packaging:'original',notes:'Caixa original envelopada; tara estimada de 30 g.',sourceUrl:'https://example.test/packaging'};
const rates=()=>[{id:1,price:'24.90',delivery_range:{min:5,max:7}},{id:2,price:45.12,delivery_time:3},{id:3,price:1,delivery_time:1},{id:17,error:'sem serviço'}];
const fetcher=async()=>Response.json(rates());
async function envWithProduct(overrides={}){const env={...setup(),SUPERFRETE_CONFIG_KEY:'b'.repeat(64)};const id=await product(env,{name:'Produto com caixa original',category:'manuais',stock:10,...overrides});env.sqlite.prepare('UPDATE products SET price_cents=?,shipping_json=? WHERE id=?').run(10000,JSON.stringify({...parcel,packaging:'protective'}),id);await writeShippingConfig(env,'master',{settings,version:0,token});env.sqlite.prepare('UPDATE shipping_settings SET tested_at=? WHERE id=1').run(Date.now());await writeShippingConfig(env,'master',{settings:{...settings,enabled:true},version:1});return {env,id,items:[{productId:id,quantity:2}]};}
async function quote(env,items,extra={},options={}){const r=await shippingQuoteApi(request('/api/shipping/quote',{postalCode:'77001-002',items,...extra}),env,{fetcher,...options});return {status:r.status,...await r.json()};}

test('packaging validates original box and estimates, and legacy edits preserve it unless sale unit changes',async()=>{
 assert.equal(validateShipping(parcel).packaging,'original');
 for(const bad of [{...parcel,weightKg:0},{...parcel,notes:''},{...parcel,basis:'manufacturer',sourceUrl:''},{...parcel,widthCm:NaN},{...parcel,price:1}])assert.throws(()=>validateShipping(bad));
 assert.throws(()=>validateShipping(parcel,{saleUnit:'kg'}));
 assert(!('shipping' in publicProduct({shipping:parcel,price:10},{showPrices:true})));
 const env=setup(),input={sku:'SHIP-TEST',name:'Teste embalagem',category:'manuais',unit:'Unidade',description:'',priceCents:10000,comparePriceCents:0,stock:10,active:true,imageUrl:'/assets/product-placeholder.svg'};
 let p=await saveProduct(env.DB,'owner',validateProduct({...input,shipping:parcel}));
 p=await saveProduct(env.DB,'owner',validateProduct({...input,version:p.version},{updating:true}),p.id);assert.equal(p.shipping.packaging,'original');
 p=await saveProduct(env.DB,'owner',validateProduct({...input,saleUnit:'kg',version:p.version},{updating:true}),p.id);assert.equal(p.shipping.mode,'consult');
});
test('token is encrypted, master protected, version checked and tested in production before activation',async()=>{
 const env={...setup(),SUPERFRETE_CONFIG_KEY:'a'.repeat(64)},c=await customer(env);
 const encrypted=encryptToken(env,token);assert(!encrypted.includes(token));assert.equal(decryptToken(env,encrypted),token);assert.throws(()=>decryptToken({...env,SUPERFRETE_CONFIG_KEY:'b'.repeat(64)},encrypted));
 const body={settings,version:0,token};
 for(const [opts,status] of [[{},401],[{cookie:c.cookie},403],[{master:true,origin:'https://evil.test'},403]])assert.equal((await adminShippingApi(request('/api/admin/shipping',body,opts),env)).status,status);
 let r=await adminShippingApi(request('/api/admin/shipping',body,{master:true}),env);assert.equal(r.status,200);assert(!(await r.text()).includes(token));
 await assert.rejects(()=>writeShippingConfig(env,'owner',body),e=>e.status===409);
 await assert.rejects(()=>writeShippingConfig(env,'owner',{settings:{...settings,enabled:true},version:1}),/teste/);
 r=await adminShippingApi(request('/api/admin/shipping/test',{postalCode:'77001002'},{master:true}),env,'test',{fetcher});assert.equal(r.status,200);
 await writeShippingConfig(env,'owner',{settings:{...settings,enabled:true},version:1});
 assert.equal((await (await shippingStatus(request('/api/shipping/status'),env)).json()).enabled,true);
 const rows=env.sqlite.prepare('SELECT detail_json FROM management_audit').all();assert(!JSON.stringify(rows).includes(token));
 await assert.rejects(()=>writeShippingConfig(env,'owner',{settings:{...settings,enabled:true,originPostalCode:'01001000'},version:2}),/teste/);
 await writeShippingConfig(env,'owner',{settings:{...settings,environment:'sandbox'},version:2});assert.equal((await readShippingConfig(env.DB)).encrypted,'');
});
test('server controls parcel, stock and insurance, caches rates, hides source prices and filters unsupported carriers',async()=>{
 const {env,id,items}=await envWithProduct();let calls=0;
 const fake=async(url,options)=>{calls++;assert.equal(url,'https://api.superfrete.com/api/v0/calculator');assert.equal(options.headers.Authorization,'Bearer '+token);assert.equal(options.redirect,'manual');const body=JSON.parse(options.body);assert.equal(body.options.insurance_value,200);assert.deepEqual(body.products,[{quantity:2,weight:.4,height:5,width:10,length:30}]);assert.equal(body.to.postal_code,'77001002');return fetcher();};
 const a=await quote(env,items,{}, {fetcher:fake});assert.equal(a.status,'quoted');assert.equal(a.options.length,2);assert.equal(a.options[0].priceCents,2490);assert(a.estimated);assert(!JSON.stringify(a).includes(token));assert(!JSON.stringify(a).includes('insurance_value'));
 const b=await quote(env,items,{}, {fetcher:fake});assert.equal(b.quoteId,a.quoteId);assert.equal(calls,1);
 for(const extra of [{package:{weight:.01}},{postalCode:'<invalid>'},{items:[{productId:id,quantity:1,weight:.01}]},{items:[{productId:id,quantity:11}]},{items:[{productId:id,quantity:.5}]}]){const c=await quote(env,items,extra);assert([400,409].includes(c.status));}
 assert.equal((await shippingQuoteApi(request('/api/shipping/quote',{postalCode:'77001002',items},{origin:'https://evil.test'}),env)).status,403);
});
test('missing profiles, kg sales, absent prices and local-only mixer require team without provider calls',async()=>{
 for(const change of ["shipping_json='{\"mode\":\"consult\"}'","sale_unit='kg'","price_cents=NULL","sku='L2-24524'"]){const {env,id,items}=await envWithProduct();env.sqlite.exec('UPDATE products SET '+change);const r=await quote(env,items,{}, {fetcher:()=>{throw Error('must not call provider');}});assert.equal(r.status,'manual');assert(r.pending.length);}
});
test('selected rate is revalidated before WhatsApp, preserves quantity, and rejects stale, foreign or forged quotes',async()=>{
 const {env,id,items}=await envWithProduct(),result=await quote(env,items),shipping={postalCode:'77001002',quoteId:result.quoteId,serviceId:'1'};
 let r=await quoteApi(request('/api/quote',{items,couponCode:'',storeIndex:0,preview:false,shipping}),env);assert.equal(r.status,200);let d=await r.json();assert(d.message.includes('24,90'));assert(d.message.includes('PAC'));assert(d.message.includes('Quantidade: 2 unidades'));assert(d.message.includes('conferir antes de contratar'));assert(!d.message.includes('100,00'));
 const snapshot=JSON.parse(env.sqlite.prepare('SELECT snapshot_json FROM quote_requests').get().snapshot_json);assert.equal(snapshot.shipping.priceCents,2490);assert.equal(snapshot.items[0].quantity,2);
 const source=await shippingProducts(env,items);
 for(const tamper of [{...shipping,postalCode:'01001000'},{...shipping,quoteId:crypto.randomUUID()},{...shipping,serviceId:'3'},{...shipping,priceCents:1}])await assert.rejects(()=>resolveShippingSelection(env,tamper,source.products,source.cart));
 const changed=await shippingProducts(env,[{productId:id,quantity:3}]);await assert.rejects(()=>resolveShippingSelection(env,shipping,changed.products,changed.cart),e=>e.status===409);
 env.sqlite.prepare('UPDATE shipping_quotes SET expires_at=?').run(Date.now()-1);await assert.rejects(()=>resolveShippingSelection(env,shipping,source.products,source.cart),e=>e.status===409);
 const manual=await resolveShippingSelection(env,{postalCode:'77001002'},source.products,source.cart);assert.equal(manual.status,'manual');
});
test('carrier failures have sanitized messages and rate limiting protects outbound requests',async()=>{
 assert.deepEqual(normalizeRates([{id:1,price:0,delivery_time:1},{id:2,price:20,delivery_range:{min:5,max:2}},null],['1','2']),[]);
 for(const response of [()=>{throw Error(token);},()=>new Response(token,{status:500}),()=>Response.json({error:token},{status:401})])await assert.rejects(()=>calculateSuperfrete(settings,token,{postalCode:'77001002'},{fetcher:response}),e=>!e.message.includes(token));
 const {env,items}=await envWithProduct();let last;for(let i=0;i<21;i++)last=await quote(env,items);assert.equal(last.status,429);
});
test('provider redirects are rejected without following them or exposing the token',async()=>{
 let calls=0;
 const redirecting=async(url,options)=>{calls++;assert.equal(options.redirect,'manual');return new Response('redirect '+token,{status:307,headers:{Location:'https://example.test/collect'}});};
 await assert.rejects(()=>calculateSuperfrete(settings,token,{postalCode:'77001002'},{fetcher:redirecting}),e=>e.status===503&&!e.message.includes(token));
 assert.equal(calls,1);
});

test('one original box is quoted as a ready parcel and multiple original boxes need separate volumes',async()=>{
 const {env,id}=await envWithProduct();env.sqlite.prepare('UPDATE products SET shipping_json=? WHERE id=?').run(JSON.stringify(parcel),id);
 let calls=0;
 const packed=async(url,options)=>{calls++;const body=JSON.parse(options.body);assert.deepEqual(body.package,{weight:.4,height:5,width:10,length:30});assert(!('products' in body));assert.equal(body.options.insurance_value,100);return fetcher();};
 const one=await quote(env,[{productId:id,quantity:1}],{},{fetcher:packed});assert.equal(one.status,'quoted');assert.equal(calls,1);
 const two=await quote(env,[{productId:id,quantity:2}],{},{fetcher:()=>{throw Error('must not rebox original cartons');}});assert.equal(two.status,'manual');assert.match(two.pending[0].reason,/Caixa original/);
});
