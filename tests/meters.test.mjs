import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProduct} from '../lib/product-validation.mjs';
import {saveProduct,readCatalog} from '../lib/catalog.mjs';
import {setup,customer,request,product} from './helpers/shopping-db.mjs';
import {purchasesApi,purchaseHistory} from '../lib/customer-shopping.mjs';
import {validQuantity,quantityText,defaultQuantity,lineTotal} from '../storefront/quantities.mjs';
import {addQuoteItem,quoteMessage,reconcileQuoteCart} from '../storefront/quote-cart.mjs';
import {answerBabi} from '../storefront/babi-guide.mjs';
import {productDetail} from '../storefront/product-detail.mjs';

test('meter stock and fractional quotations retain precision, labels and price privacy',async()=>{
 const env=setup();
 const p=await saveProduct(env.DB,'test',validateProduct({sku:'CABO-METRO',name:'Cabo de aço 3 mm',brand:'',category:'acessorios',unit:'Metro',saleUnit:'m',description:'Venda por metro.',stock:915.675,priceCents:180,comparePriceCents:0,active:true,imageUrl:'/assets/product-placeholder.svg'}));
 assert.equal(p.stock,915.675);assert.equal(p.saleUnit,'m');assert.equal(defaultQuantity(p),1);
 assert.equal(defaultQuantity({...p,stock:.28}),.28);
 assert.equal(quantityText(1.25,p),'1,25 m');assert.equal(lineTotal(p,1.25),225);
 for(const n of [.001,.28,1.25])assert(validQuantity(n,p));
 for(const n of [0,-1,.0001,NaN,Infinity])assert(!validQuantity(n,p));
 assert(!validQuantity(.5,{saleUnit:'unit'}));assert(!validQuantity(.05,{saleUnit:'kg'}));
 const cart=addQuoteItem({},p,1.25);assert.deepEqual(cart,{[p.id]:1.25});
 assert(quoteMessage(cart,[p]).includes('Cabo de aço 3 mm\nQuantidade: 1,25 m'));
 assert.deepEqual(reconcileQuoteCart(cart,[{...p,stock:.28}]),{[p.id]:.28});
 const publicP=(await readCatalog(env.DB)).products[0];assert.equal(publicP.price,null);
 const html=productDetail(publicP);assert(html.includes('Venda por metro'));assert(!html.includes('R$'));
});

test('Babi asks for confirmation and adds fractional meters without treating them as units',()=>{
 const p={id:'hose',sku:'HOSE',name:'Mangueira cristal',category:'acessorios',categoryLabel:'Mangueiras',unit:'Metro',saleUnit:'m',stock:10,price:null,active:true};
 const catalog={products:[p],settings:{showPrices:false}};
 const reply=answerBabi('coloca 2,5 metros dessa',catalog,{results:[p.id]});
 assert.deepEqual(reply.state.pendingAdd,{id:p.id,quantity:2.5});
 const compact=answerBabi('coloca 2,5m dessa',catalog,{results:[p.id]});
 assert.deepEqual(compact.state.pendingAdd,{id:p.id,quantity:2.5});
 const confirmed=answerBabi('sim',catalog,reply.state);
 assert.deepEqual(confirmed.action,{type:'add',id:p.id,quantity:2.5});
});

test('master purchase history preserves meter quantities and rejects excess precision',async()=>{
 const env=setup(),c=await customer(env),p=await product(env,{saleUnit:'m',stock:4.5,name:'Mangueira'});
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());
 const body={id:crypto.randomUUID(),customerId:c.id,date,reference:'',items:[{productId:p,quantity:2.125}]};
 const response=await purchasesApi(request('/api/admin/purchases',body,{master:true}),env);assert.equal(response.status,201);
 const rows=await purchaseHistory(env.DB,c.id);assert.equal(rows[0].items[0].quantity,2.125);assert.equal(rows[0].items[0].saleUnit,'m');
 const invalid=await purchasesApi(request('/api/admin/purchases',{...body,id:crypto.randomUUID(),items:[{productId:p,quantity:2.1234}]},{master:true}),env);assert.equal(invalid.status,400);
});
