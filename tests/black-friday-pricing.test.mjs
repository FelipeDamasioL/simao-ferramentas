import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,product,request} from './helpers/shopping-db.mjs';
import {blackFridayCampaign as campaign,blackFridayRules} from '../storefront/black-friday.mjs';
import {applyPromotions,defaultMarketing,validateRule,marketingApi,readMarketing} from '../lib/marketing.mjs';
import {publicProduct} from '../lib/catalog-settings.mjs';
import {readCatalog,readSelectedProducts} from '../lib/catalog.mjs';
import {quoteApi} from '../lib/quote-api.mjs';
import {publicBabiProduct} from '../storefront/babi-guide.mjs';
import {cartItems} from '../storefront/cart-view.mjs';
import {productCard} from '../storefront/ui.mjs';
import {lineTotal} from '../storefront/quantities.mjs';
import {toolboxKits} from '../storefront/toolbox-kits.mjs';

const rule=blackFridayRules.find(r=>r.kind==='promotion');
const base=extra=>({id:crypto.randomUUID(),sku:'TEST-BF',name:'Ferramenta de teste',price:10000,old:0,stock:3,active:true,saleUnit:'unit',unit:'Unidade',category:'manuais',imageUrl:'/assets/product-placeholder.svg',...extra});
const during=campaign.startsAt+3600000;
const current=t=>t.mock.method(Date,'now',()=>during);
async function priced(env,price=10000,options={}){const id=await product(env,options);env.sqlite.prepare('UPDATE products SET price_cents=? WHERE id=?').run(price,id);return id;}
async function save(env,data,version=0){return marketingApi(request('/api/admin/marketing',{id:rule.id,kind:'promotion',version,data},{master:true}),env);}
async function quote(env,items,extra={}){const response=await quoteApi(request('/api/quote',{items,couponCode:'',storeIndex:0,preview:false,...extra}),env);return {status:response.status,...await response.json()};}

test('Black Friday applies exactly 15% only within the authorized Brasília day and never changes the source',()=>{
 const p=base(),before=structuredClone(p);
 assert.equal(applyPromotions(p,[rule],campaign.startsAt-1).promotion,null);
 const first=applyPromotions(p,[rule],campaign.startsAt);
 assert.equal(first.price,8500);assert.equal(first.old,10000);
 assert.equal(first.promotion.endsAt,campaign.endsAt);
 assert.equal(applyPromotions(p,[rule],campaign.endsAt-1).price,8500);
 assert.equal(applyPromotions(p,[rule],campaign.endsAt).price,10000);
 assert.equal(applyPromotions(p,[rule],campaign.endsAt).promotion,null);
 assert.deepEqual(p,before);
 assert.equal(applyPromotions(first,[rule],during).price,8500);
 const expired=applyPromotions(first,[rule],campaign.endsAt);
 assert.equal(expired.price,10000);assert.equal(expired.old,0);assert.equal(expired.promotion,null);
});

test('existing campaigns, manual reductions and explicitly excluded offers keep their prices',()=>{
 const p=base(),existing={id:'existing',kind:'promotion',data:{...rule.data,productIds:[p.id],allProducts:false,preservePromotions:false,value:5}};
 const result=applyPromotions(p,[rule,existing],during);
 assert.equal(result.price,9500);assert.equal(result.promotion.id,'existing');
 assert.equal(applyPromotions({...p,old:11000},[rule],during).price,10000);
 assert.equal(applyPromotions({...p,old:11000},[rule],during).promotion,null);
 for(const id of campaign.excludedProductIds)assert.equal(applyPromotions({...p,id},[rule],during).promotion,null);
 const csm=base({id:campaign.excludedProductIds[0],sku:'L2-24524',brand:'CSM',price:498000});
 const mixer=applyPromotions(csm,defaultMarketing,during);
 assert.equal(mixer.price,498000);assert.equal(mixer.promotion.id,'default-csm-promotion');
});

test('only available, priced quantities qualify, including minimum weights and lengths',()=>{
 for(const price of [null,0,-1,1.5,NaN])assert.equal(applyPromotions(base({price}),[rule],during).promotion,null);
 for(const stock of [null,0,-1,.5,NaN,Infinity])assert.equal(applyPromotions(base({stock}),[rule],during).promotion,null);
 for(const data of [{active:false},{removedAt:1}])assert.equal(applyPromotions(base(data),[rule],during).promotion,null);
 for(const [saleUnit,min] of [['kg',.1],['m',.001]]){
  assert.equal(applyPromotions(base({saleUnit,stock:min/2}),[rule],during).promotion,null);
  assert.equal(applyPromotions(base({saleUnit,stock:min}),[rule],during).price,8500);
 }
 assert.equal(applyPromotions(base({price:1999}),[rule],during).price,1699);
 assert.equal(lineTotal(applyPromotions(base({price:1999,saleUnit:'m'}),[rule],during),1.25),2124);
});

test('the public card, cart and Babi share the promotional price while other private prices stay hidden',t=>{
 current(t);
 const p=publicProduct(applyPromotions(base(),[rule]),{showPrices:false});
 assert.equal(p.price,8500);assert.equal(p.old,10000);assert.equal(p.badge,'-15%');assert.equal(p.pricesHidden,false);
 assert.equal(publicBabiProduct(p,false).price,8500);
 assert.match(productCard(p),/-15%/);assert.match(productCard(p),/85,00/);assert.match(productCard(p),/100,00/);
 assert.match(cartItems([p],{[p.id]:2}),/85,00/);
 const untouched=publicProduct(applyPromotions(base({id:campaign.excludedProductIds[0]}),[rule]),{showPrices:false});
 assert.equal(untouched.price,null);assert.equal(untouched.promotion,null);
});

test('global promotion scope validates types, exclusions and selected-product compatibility',()=>{
 assert.deepEqual(validateRule('promotion',rule.data),rule.data);
 assert.doesNotThrow(()=>validateRule('banner',blackFridayRules.find(r=>r.kind==='banner').data));
 for(const data of [
  {allProducts:'true'},{preservePromotions:1},{excludedProductIds:['invalid']},
  {excludedProductIds:[campaign.excludedProductIds[0],campaign.excludedProductIds[0]]},
  {excludedProductIds:Array.from({length:101},()=>crypto.randomUUID())},
  {productIds:[crypto.randomUUID()]},{allProducts:false}
 ])assert.throws(()=>validateRule('promotion',{...rule.data,...data}));
 const selected={...rule.data,allProducts:false,productIds:[crypto.randomUUID()]};
 delete selected.allProducts;delete selected.preservePromotions;delete selected.excludedProductIds;
 assert.deepEqual(validateRule('promotion',selected),selected);
});

test('Welding is quoted as one complete 5 kg box at 63.75 and rejects loose or unavailable quantities',async t=>{
 current(t);const env=setup({blackFriday:true}),id='d5de5c7e-d27d-42e1-8dfa-a7cf83217bc4';
 const temp=await priced(env,7500,{name:'Eletrodo Welding 6013 - 2,5 mm — caixa de 5 kg',saleUnit:'unit',stock:1});
 env.sqlite.prepare('UPDATE products SET id=?,sku=?,unit=?,description=? WHERE id=?').run(id,'005812','Caixa fechada de 5 kg','Caixa fechada de 5 kg. A granel: somente presencial na loja.',temp);
 const p=(await readSelectedProducts(env.DB,[id])).products.find(p=>p.id===id);
 assert.equal(p.price,6375);assert.equal(p.old,7500);assert.equal(p.saleUnit,'unit');assert.equal(p.stock,1);
 const q=await quote(env,[{productId:id,quantity:1}]);assert.equal(q.status,200);assert.match(q.message,/63,75/);assert.match(q.message,/caixa de 5 kg/);
 for(const quantity of [.1,.5,2,5])assert.equal((await quote(env,[{productId:id,quantity}])).status,409);
 assert.equal(env.sqlite.prepare('SELECT price_cents FROM products WHERE id=?').get(id).price_cents,7500);
 t.mock.method(Date,'now',()=>campaign.endsAt);
 const ended=(await readSelectedProducts(env.DB,[id])).products[0];assert.equal(ended.promotion,null);assert.equal(ended.price,null);
});

test('master can pause and resume the campaign with exclusions intact; its banner follows actual offers',async t=>{
 current(t);const env=setup({blackFriday:true});
 assert(!(await readCatalog(env.DB)).banners.some(b=>b.id===campaign.bannerId));
 const id=await priced(env);let catalog=await readCatalog(env.DB);
 assert.equal(catalog.products.find(p=>p.id===id).price,8500);
 assert(catalog.banners.some(b=>b.id===campaign.bannerId));
 assert.equal((await save(env,{...rule.data,active:false})).status,200);
 catalog=await readCatalog(env.DB);
 assert.equal(catalog.products.find(p=>p.id===id).price,null);
 assert(!catalog.banners.some(b=>b.id===campaign.bannerId));
 const paused=(await readMarketing(env.DB)).find(r=>r.id===campaign.id);
 assert.equal(paused.data.allProducts,true);assert.deepEqual(paused.data.excludedProductIds,campaign.excludedProductIds);
 assert.equal((await save(env,{...paused.data,active:true},1)).status,200);
 catalog=await readCatalog(env.DB);assert.equal(catalog.products.find(p=>p.id===id).price,8500);
 assert(catalog.banners.some(b=>b.id===campaign.bannerId));
 assert.equal(env.sqlite.prepare('SELECT price_cents FROM products WHERE id=?').get(id).price_cents,10000);
 t.mock.method(Date,'now',()=>campaign.endsAt);
 catalog=await readCatalog(env.DB);assert.equal(catalog.products.find(p=>p.id===id).price,null);
 assert(!catalog.banners.some(b=>b.id===campaign.bannerId));
});

test('full and selected catalog calculate assembled-kit stock before offering a discount',async t=>{
 current(t);const env=setup({blackFriday:true}),sku='SIMAO-KIT-ESSENCIAL';
 const kit=await priced(env,30000);env.sqlite.prepare('UPDATE products SET sku=?,stock=10 WHERE id=?').run(sku,kit);
 const componentIds=[];
 for(const componentSku of toolboxKits[sku].skus){const id=await product(env,{stock:2});componentIds.push(id);env.sqlite.prepare('UPDATE products SET sku=? WHERE id=?').run(componentSku,id);}
 for(const load of [()=>readCatalog(env.DB),()=>readSelectedProducts(env.DB,[kit])]){
  const p=(await load()).products.find(p=>p.id===kit);assert.equal(p.stock,2);assert.equal(p.price,25500);
 }
 env.sqlite.prepare('UPDATE products SET stock=0 WHERE id=?').run(componentIds[0]);
 for(const load of [()=>readCatalog(env.DB),()=>readSelectedProducts(env.DB,[kit])]){
  const p=(await load()).products.find(p=>p.id===kit);assert.equal(p.stock,0);assert.equal(p.price,null);assert.equal(p.promotion,null);
 }
 assert.equal((await quote(env,[{productId:kit,quantity:1}])).status,409);
});

test('quotes recalculate public discounts, preserve quantities, cap validity and reject coupon stacking',async t=>{
 t.mock.method(Date,'now',()=>campaign.endsAt-60000);
 const env=setup({blackFriday:true}),id=await priced(env,1999,{saleUnit:'m',stock:3});
 const coupon={active:true,title:'Cupom adicional',startsAt:null,endsAt:campaign.endsAt,productIds:[],discountType:'percent',value:10,customerId:null,code:'EXTRA10'};
 assert.equal((await marketingApi(request('/api/admin/marketing',{id:crypto.randomUUID(),kind:'coupon',version:0,data:coupon},{master:true}),env)).status,200);
 const items=[{productId:id,quantity:1.25}],q=await quote(env,items);
 assert.equal(q.status,200);assert.equal(q.expiresAt,campaign.endsAt);
 assert.match(q.message,/Quantidade: 1,25 m/);assert.match(q.message,/Preço promocional por metro: R\$\s*16,99/);
 const snapshot=JSON.parse(env.sqlite.prepare('SELECT snapshot_json FROM quote_requests WHERE id=?').get(q.id).snapshot_json);
 assert.equal(snapshot.items[0].price,1699);assert.equal(snapshot.items[0].quantity,1.25);
 assert.equal((await quote(env,items,{couponCode:'EXTRA10'})).status,400);
 assert.equal(env.sqlite.prepare('SELECT price_cents FROM products WHERE id=?').get(id).price_cents,1999);
 t.mock.method(Date,'now',()=>campaign.endsAt);
 const ended=await quote(env,items);assert.equal(ended.status,200);assert(!ended.message.includes('16,99'));
});
