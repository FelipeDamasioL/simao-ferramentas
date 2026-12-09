import test from 'node:test';
import assert from 'node:assert/strict';
import {productCard} from '../storefront/ui.mjs';
import {productDetail} from '../storefront/product-detail.mjs';
import {addQuoteItem,reconcileQuoteCart,quoteMessage} from '../storefront/quote-cart.mjs';
import {storeContacts} from '../storefront/store-contact.mjs';

const unit={id:'foam',sku:'ESP-1',name:'Espuma de teste',brand:'Teste',category:'acessorios',categoryLabel:'Acessórios',unit:'Unidade',saleUnit:'unit',stock:4,price:null,pricesHidden:true,active:true,description:'Produto de teste',imageUrl:'/assets/product-placeholder.svg'};
const meter={...unit,id:'hose',sku:'MAN-1',name:'Mangueira de teste',unit:'Metro',saleUnit:'m',stock:3.5};

test('positive stock can enter a quotation without disclosing prices; unavailable items cannot',()=>{
 for(const render of [productCard,productDetail]){
  const html=render(unit);assert(html.includes('data-add="foam"'));assert(html.includes('Adicionar ao orçamento'));assert(!html.includes('R$'));
  for(const stock of [0,null])assert(!render({...unit,stock}).includes('data-add='));
  assert(!render({...unit,active:false}).includes('data-add='));
 }
 assert(productCard(meter).includes('Escolher quantidade'));
 const detail=productDetail(meter);assert(detail.includes('id="detail-quantity"'));assert(detail.includes('step="0.001"'));assert(detail.includes('max="3.5"'));assert(!detail.includes('R$'));
});

test('a list keeps multiple items and fractional quantities when selecting either store',()=>{
 let cart=addQuoteItem({},unit,2);cart=addQuoteItem(cart,meter,1.25);
 const reloaded=reconcileQuoteCart(JSON.parse(JSON.stringify(cart)),[unit,meter]);
 assert.deepEqual(reloaded,{foam:2,hose:1.25});
 const message=quoteMessage(reloaded,[unit,meter]);
 assert(message.includes('Espuma de teste\nQuantidade: 2 unidades'));assert(message.includes('Mangueira de teste\nQuantidade: 1,25 m'));assert(message.includes('ESP-1'));assert(message.includes('MAN-1'));
 assert(!message.includes('R$'));assert(!message.includes('pagamento aprovado'));
 for(const store of storeContacts){const url=new URL(store.whatsapp+'?text='+encodeURIComponent(message));assert.equal(url.searchParams.get('text'),message);}
 assert.notEqual(storeContacts[0].whatsapp,storeContacts[1].whatsapp);
 assert.throws(()=>addQuoteItem(cart,unit,3));
 assert.deepEqual(reconcileQuoteCart(cart,[unit,{...meter,stock:.75}]),{foam:2,hose:.75});
});

test('each quotation line spells out unit, pair and fractional quantities',()=>{
 const weight={...unit,id:'nails',sku:'P-1',name:'Pregos',saleUnit:'kg',unit:'Quilo'},pair={...unit,id:'boot',sku:'B-1',name:'Botina',unit:'Par'};
 const message=quoteMessage({foam:1,nails:.25,boot:3},[unit,weight,pair]);
 assert.match(message,/Espuma de teste\nQuantidade: 1 unidade\nCódigo: ESP-1/);
 assert.match(message,/Pregos\nQuantidade: 0,25 kg\nCódigo: P-1/);
 assert.match(message,/Botina\nQuantidade: 3 unidades \(cada unidade = 1 par\)\nCódigo: B-1/);
});
