import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recommend,discover} from '../storefront/recommendations.mjs';
import {shoppingApi,purchasesApi,recommendationsApi} from '../lib/customer-shopping.mjs';
import {setup,request,customer,product} from './helpers/shopping-db.mjs';
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());
const body=(c,p,extra={})=>({id:crypto.randomUUID(),customerId:c.id,date:today(),reference:'',items:[{productId:p,quantity:1}],...extra});
const buy=(env,b,options={master:true})=>purchasesApi(request('/api/admin/purchases',b,options),env);
const shop=(env,action,body,c)=>shoppingApi(request('/api/account/'+action,body,{cookie:c.cookie}),env,action);
test('recommendations prioritize repeated purchases, reserve discovery, ignore zero stock and expired/voided purchases',()=>{
 const products=Array.from({length:24},(_,i)=>({id:String(i),name:'Produto '+i,category:i<8?'eletrodos':i<16?'parafusos':'chaves',stock:10,active:true,imageUrl:'/photo.jpg'}));products.push({id:'zero',name:'Sem estoque',category:'eletrodos',stock:0});
 const now=Date.now(),purchases=[0,0,1].map(productId=>({productId:String(productId),purchasedAt:now-86400000,quantity:1}));purchases.push({productId:'8',purchasedAt:now,quantity:100000},{productId:'9',purchasedAt:now,voidedAt:now},{productId:'10',purchasedAt:now-400*86400000});
 const result=recommend({products,purchases,now});assert.equal(result.mode,'purchases');assert.equal(result.items.length,8);assert.equal(result.items.filter(p=>p.category==='eletrodos').length,6);assert(!result.items.some(p=>p.id==='zero'));assert(new Set(discover(products,6).map(p=>p.category)).size===3);
});
test('only master may record purchases; CSRF rejected; fractional kg preserved; retries do not duplicate',async()=>{
 const env=setup(),c=await customer(env),p=await product(env,{saleUnit:'kg'}),b=body(c,p,{items:[{productId:p,quantity:.125}],reference:'TEST-001'});
 assert.equal((await buy(env,b,{cookie:c.cookie})).status,403);assert.equal((await buy(env,b,{master:true,origin:'https://evil.test'})).status,403);
 assert.equal((await buy(env,b)).status,201);assert.equal((await buy(env,b)).status,200);assert.equal((await buy(env,{...b,items:[{productId:p,quantity:2}]})).status,409);
 assert.equal((await buy(env,{...b,id:crypto.randomUUID()})).status,409);
 const data=await(await shop(env,'shopping',undefined,c)).json();assert.equal(data.purchases.length,1);assert.equal(data.purchases[0].items[0].quantity,.125);assert.equal((await env.DB.prepare('SELECT stock FROM products WHERE id=?').bind(p).first()).stock,10);
});
test('purchase validation rejects future dates, injected fields, duplicate products, invalid quantities and unknown customers',async()=>{
 const env=setup(),c=await customer(env),p=await product(env),b=body(c,p);
 for(const value of [0,-1,.5,1000001])assert.equal((await buy(env,{...b,items:[{productId:p,quantity:value}]})).status,400);
 assert.equal((await buy(env,{...b,date:'2099-01-01'})).status,400);assert.equal((await buy(env,{...b,date:'2026-02-30'})).status,400);assert.equal((await buy(env,{...b,role:'master'})).status,400);assert.equal((await buy(env,{...b,items:[...b.items,...b.items]})).status,400);assert.equal((await buy(env,{...b,customerId:crypto.randomUUID()})).status,404);
});
test('customer history, favorites and recommendations remain scoped to the authenticated customer',async()=>{
 const env=setup(),a=await customer(env,'Primeiro'),b=await customer(env,'Segundo'),p=await product(env);
 await buy(env,body(a,p));assert.equal((await(await shop(env,'shopping',undefined,b)).json()).purchases.length,0);
 assert.equal((await shop(env,'shopping-event',{productId:p,type:'favorite',selected:true},a)).status,200);assert.deepEqual((await(await shop(env,'shopping',undefined,b)).json()).favorites,[]);
 assert.equal((await shop(env,'shopping-event',{productId:p,type:'view',customerId:a.id},b)).status,400);
 const personal=await(await recommendationsApi(request('/api/recommendations',undefined,{cookie:a.cookie}),env)).json();assert.equal(personal.mode,'purchases');assert(!JSON.stringify(personal).includes(a.id));assert(!JSON.stringify(personal).includes('example.test'));
 const general=await(await recommendationsApi(request('/api/recommendations',undefined,{cookie:b.cookie}),env)).json();assert.equal(general.mode,'discovery');
 assert.equal((await shop(env,'shopping-preferences',{enabled:false},a)).status,200);assert.equal((await(await recommendationsApi(request('/api/recommendations',undefined,{cookie:a.cookie}),env)).json()).mode,'discovery');
});
test('voided purchases stop affecting personal and weekly/monthly rankings, and can be restored',async()=>{
 const env=setup(),c=await customer(env),p=await product(env),b=body(c,p);await buy(env,b);
 let data=await(await recommendationsApi(request('/api/recommendations',undefined,{cookie:c.cookie}),env)).json();assert.deepEqual(data.best[7],[p]);assert.deepEqual(data.best[30],[p]);
 const patch=voided=>purchasesApi(request('/api/admin/purchases',{id:b.id,customerId:c.id,voided},{master:true,method:'PATCH'}),env);
 assert.equal((await patch(true)).status,200);data=await(await recommendationsApi(request('/api/recommendations',undefined,{cookie:c.cookie}),env)).json();assert.equal(data.mode,'discovery');assert.deepEqual(data.best[7],[]);assert.equal((await patch(false)).status,200);assert.equal((await(await recommendationsApi(request('/api/recommendations',undefined,{cookie:c.cookie}),env)).json()).mode,'purchases');
});
test('clearing browsing retains favorites; repeated views are capped and invalid product events fail',async()=>{
 const env=setup(),c=await customer(env),p=await product(env);for(let i=0;i<5;i++)await shop(env,'shopping-event',{type:'view',productId:p},c);await shop(env,'shopping-event',{type:'favorite',productId:p,selected:true},c);
 assert.equal((await env.DB.prepare('SELECT views FROM customer_signals').first()).views,1);await shop(env,'shopping-preferences',{enabled:true,clear:true},c);const row=await env.DB.prepare('SELECT * FROM customer_signals').first();assert.equal(row.views,0);assert.equal(row.favorite,1);assert.equal((await shop(env,'shopping-event',{type:'view',productId:crypto.randomUUID()},c)).status,404);
});
