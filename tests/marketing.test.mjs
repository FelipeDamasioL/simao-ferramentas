import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,request,customer,product} from './helpers/shopping-db.mjs';
import {marketingApi,validateRule,ruleLive,applyPromotions,defaultMarketing} from '../lib/marketing.mjs';
import {quoteApi,benefitFor} from '../lib/quote-api.mjs';
import {customerPasswordApi} from '../lib/customer-management.mjs';
import {accountApi} from '../lib/account-api.mjs';
import {verifyPassword,digest} from '../lib/account-crypto.mjs';
import {readCatalog,toProduct} from '../lib/catalog.mjs';
const base=()=>({active:true,title:'Oferta de teste',startsAt:null,endsAt:Date.now()+3600000});
const coupon=(extra={})=>({...base(),productIds:[],discountType:'percent',value:10,customerId:null,code:'TESTE10',...extra});
const campaign=(ids,extra={})=>({...base(),productIds:ids,discountType:'percent',value:20,publicPrice:true,paymentText:'Pix',deliveryText:'Retirada',...extra});
async function save(env,kind,data,{id=crypto.randomUUID(),version=0,...options}={}){const response=await marketingApi(request('/api/admin/marketing',{id,kind,data,version},{master:true,...options}),env);return {status:response.status,...await response.json()};}
async function priced(env,price=10000,options={}){const id=await product(env,options);await env.DB.prepare('UPDATE products SET price_cents=? WHERE id=?').bind(price,id).run();return id;}
async function quote(env,items,extra={},options={}){const response=await quoteApi(request('/api/quote',{items,couponCode:'',storeIndex:0,preview:true,...extra},options),env);return {status:response.status,...await response.json()};}
test('coupons require expiry, honor exact start/end boundaries and reject unknown fields',()=>{
 assert.throws(()=>validateRule('coupon',coupon({endsAt:null})),/validade/);
 assert.throws(()=>validateRule('coupon',coupon({startsAt:2000,endsAt:1000})),/vencimento/);
 assert.throws(()=>validateRule('coupon',coupon({value:100})),/percentual/);
 assert.throws(()=>validateRule('coupon',coupon({role:'master'})));
 assert.equal(validateRule('coupon',coupon({code:' teste10 '})).code,'TESTE10');
 const d=base();d.startsAt=1000;d.endsAt=2000;assert(!ruleLive(d,999));assert(ruleLive(d,1000));assert(!ruleLive(d,2000));assert(!ruleLive({...d,active:false},1500));
});
test('marketing requires master and same-origin; concurrent edits cannot overwrite or duplicate audits',async()=>{
 const env=setup(),c=await customer(env),id=crypto.randomUUID();
 assert.equal((await save(env,'coupon',coupon(),{id,master:false})).status,401);
 assert.equal((await save(env,'coupon',coupon(),{id,cookie:c.cookie})).status,403);
 assert.equal((await save(env,'coupon',coupon(),{id,origin:'https://evil.test'})).status,403);
 const first=await save(env,'coupon',coupon(),{id});assert.equal(first.status,200);
 const results=await Promise.all([save(env,'coupon',coupon({value:15}),{id,version:1}),save(env,'coupon',coupon({value:25}),{id,version:1})]);
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
 assert.equal((await env.DB.prepare('SELECT count(*) AS n FROM management_audit').first()).n,2);
 assert.equal((await save(env,'coupon',coupon())).status,409);
});
test('banners reject external destinations and missing uploads; default CSM can be paused without reappearing',async()=>{
 const env=setup(),d=structuredClone(defaultMarketing[0]);d.data.productId=null;
 assert.throws(()=>validateRule('banner',{...d.data,href:'//evil.test'}));
 assert.throws(()=>validateRule('banner',{...d.data,href:'/%2f/evil.test'}));
 assert.throws(()=>validateRule('banner',{...d.data,imageUrl:'https://evil.test/banner.jpg'}));
 const result=await save(env,'banner',{...d.data,active:false},{id:d.id});assert.equal(result.status,200);
 assert(!(await readCatalog(env.DB)).banners.some(b=>b.id===d.id));
});
test('promotions preserve base prices, end automatically and never expose private prices',async()=>{
 const env=setup(),id=await priced(env),saved=await save(env,'promotion',campaign([id]));assert.equal(saved.status,200);
 let c=await readCatalog(env.DB);assert.equal(c.products[0].price,8000);assert.equal(c.products[0].old,10000);assert.equal(c.products[0].promotion.paymentText,'Pix');
 assert.equal((await env.DB.prepare('SELECT price_cents FROM products WHERE id=?').bind(id).first()).price_cents,10000);
 await save(env,'promotion',campaign([id],{publicPrice:false}),{id:saved.rule.id,version:1});c=await readCatalog(env.DB);assert.equal(c.products[0].price,null);assert.equal(c.products[0].promotion,null);assert(!JSON.stringify(c).includes('priceCents'));
 await save(env,'promotion',campaign([id],{endsAt:Date.now()-1}),{id:saved.rule.id,version:2});c=await readCatalog(env.DB);assert.equal(c.products[0].price,null);assert.equal(c.products[0].promotion,null);
 assert.equal((await save(env,'promotion',campaign([await product(env)]))).status,400);
});
test('promotion calculations pick best price and reject unavailable products',()=>{
 const p={id:crypto.randomUUID(),price:10000,old:0,stock:2,active:true},rules=[{id:'one',kind:'promotion',data:campaign([p.id])},{id:'two',kind:'promotion',data:campaign([p.id],{discountType:'fixed',value:3000})}];
 assert.equal(applyPromotions(p,rules).price,7000);assert.equal(applyPromotions({...p,stock:0},rules).promotion,null);assert.equal(applyPromotions({...p,removedAt:1},rules).promotion,null);
 assert.equal(applyPromotions(p,[{...rules[0],data:{...rules[0].data,endsAt:1}}]).price,10000);
});
test('quotes reject expired coupons, unavailable stock, duplicated or forged items and cross-site calls',async()=>{
 const env=setup(),id=await priced(env),items=[{productId:id,quantity:2}];
 await save(env,'coupon',coupon({endsAt:Date.now()-1000}));assert.equal((await quote(env,items,{couponCode:'TESTE10'})).status,400);
 assert.equal((await quote(env,items,{}, {origin:'https://evil.test'})).status,403);
 assert.equal((await quote(env,[{productId:id,quantity:11}])).status,409);
 assert.equal((await quote(env,[...items,...items])).status,400);
 assert.equal((await quote(env,[{...items[0],price:1}])).status,400);
 assert.equal((await quote(env,items,{customerId:crypto.randomUUID()})).status,400);
 await env.DB.prepare('UPDATE products SET active=0 WHERE id=?').bind(id).run();assert.equal((await quote(env,items)).status,409);
});
test('customer discounts bind to authenticated identity and exclusive coupons cannot be used by another account',async()=>{
 const env=setup(),a=await customer(env),b=await customer(env),id=await priced(env),items=[{productId:id,quantity:2}];
 const {code,...data}=coupon({customerId:a.id,value:15});await save(env,'customer',data);
 assert.equal((await quote(env,items)).benefit,null);assert.equal((await quote(env,items,{}, {cookie:b.cookie})).benefit,null);
 const own=await quote(env,items,{}, {cookie:a.cookie});assert.equal(own.benefit.value,15);assert.equal(own.benefit.savingsCents,null);
 await save(env,'coupon',coupon({customerId:a.id}));assert.equal((await quote(env,items,{couponCode:'TESTE10'},{cookie:b.cookie})).status,400);
 const best=await quote(env,items,{couponCode:'TESTE10'},{cookie:a.cookie});assert.equal(best.benefit.kind,'customer');assert.equal(best.benefit.value,15);
});
test('quotes do not stack coupons with promotions and keep hidden product prices private',async()=>{
 const env=setup(),promo=await priced(env),normal=await priced(env,20000);await save(env,'promotion',campaign([promo]));await save(env,'coupon',coupon());
 const items=[{productId:promo,quantity:1},{productId:normal,quantity:2}],q=await quote(env,items,{preview:false,couponCode:'TESTE10'});
 assert.equal(q.status,200);assert.deepEqual(q.benefit.productIds,[normal]);assert.equal(q.benefit.savingsCents,null);assert(!q.message.includes('200,00'));assert(!q.message.includes('400,00'));assert(q.message.includes('Quantidade: 2 unidades'));assert(q.message.includes(q.id));assert(new URL(q.url).searchParams.get('text')===q.message);
 const snapshot=JSON.parse((await env.DB.prepare('SELECT snapshot_json FROM quote_requests WHERE id=?').bind(q.id).first()).snapshot_json);assert.equal(snapshot.items.find(p=>p.id===normal).price,null);
 assert.equal((await quote(env,[items[0]],{couponCode:'TESTE10'})).status,400);
});
test('fractional quantities are validated and fixed discounts are capped at eligible subtotal',async()=>{
 const env=setup(),id=await priced(env,10000,{saleUnit:'m',stock:2.5});await save(env,'coupon',coupon({discountType:'fixed',value:999999}));
 await env.DB.prepare('INSERT INTO catalog_settings(id,show_prices,version,updated_at,updated_by) VALUES(1,1,1,?,?)').bind(Date.now(),'test').run();
 const q=await quote(env,[{productId:id,quantity:1.25}],{couponCode:'TESTE10',preview:false});assert.equal(q.status,200);assert.equal(q.benefit.savingsCents,12500);assert.match(q.message,/Quantidade: 1,25 m/);
 assert.equal((await quote(env,[{productId:id,quantity:1.2345}])).status,409);
});
test('coupon expiry is checked again at send time, and quote history is master only',async()=>{
 const env=setup(),id=await priced(env),items=[{productId:id,quantity:1}],saved=await save(env,'coupon',coupon());
 assert.equal((await quote(env,items,{couponCode:'TESTE10'})).status,200);
 await save(env,'coupon',coupon({endsAt:Date.now()-1}),{id:saved.rule.id,version:1});assert.equal((await quote(env,items,{couponCode:'TESTE10',preview:false})).status,400);
 assert.equal((await marketingApi(request('/api/admin/marketing?quotes=1'),env)).status,401);
 const q=await quote(env,items,{preview:false});const list=await(await marketingApi(request('/api/admin/marketing?quotes=1',undefined,{master:true}),env)).json();assert.equal(list.quotes[0].id,q.id);
});
test('master temporary password reset revokes sessions/tokens and requires a different new password',async()=>{
 const env=setup(),c=await customer(env),password='Senha temporaria teste 2026!',body={customerId:c.id,password,version:1};
 await env.DB.prepare('UPDATE customer_accounts SET reset_hash=?,verify_hash=? WHERE id=?').bind('old-reset','old-verify',c.id).run();
 const reset=(body,options={})=>customerPasswordApi(request('/api/admin/customer-password',body,{master:true,...options}),env);
 assert.equal((await reset(body,{master:false})).status,401);assert.equal((await reset(body,{cookie:c.cookie})).status,403);assert.equal((await reset(body,{origin:'https://evil.test'})).status,403);
 assert.equal((await reset(body)).status,200);assert.equal((await reset(body)).status,409);
 const row=await env.DB.prepare('SELECT * FROM customer_accounts WHERE id=?').bind(c.id).first();assert(await verifyPassword(password,row.password_hash));assert.equal(row.must_change_password,1);assert.equal(row.auth_version,2);assert.equal(row.reset_hash,null);assert.equal(row.verify_hash,null);
 const call=(action,body,cookie='')=>accountApi(request('/api/account/'+action,body,{cookie}),env,action);
 assert.equal((await call('profile',undefined,c.cookie)).status,401);
 const login=await call('login',{identifier:row.email,password});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const session=await(await call('session',undefined,cookie)).json();assert.equal(session.user.mustChangePassword,true);assert.equal((await call('profile',undefined,cookie)).status,403);
 assert.equal((await call('password',{currentPassword:password,password},cookie)).status,400);
 const changed=await call('password',{currentPassword:password,password:password+' nova'},cookie);assert.equal(changed.status,200);const fresh=changed.headers.get('set-cookie').split(';')[0];assert.equal((await call('profile',undefined,fresh)).status,200);
 const audits=(await env.DB.prepare('SELECT * FROM management_audit').all()).results;assert.equal(audits.length,1);assert(!JSON.stringify(audits).includes(password));assert(!JSON.stringify(audits).includes(row.password_hash));
});
