import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicProduct} from '../lib/catalog-settings.mjs';
import {csmCampaign} from '../storefront/promotions.mjs';
import {priceMarkup} from '../storefront/ui.mjs';
import {cartItems} from '../storefront/cart-view.mjs';
import {publicBabiProduct,compareBabiProducts} from '../storefront/babi-guide.mjs';
import {quoteMessage} from '../storefront/quote-cart.mjs';
import {listing} from '../storefront/catalog-listing.mjs';
import {promotionHero} from '../src/promotion-hero.mjs';
import {getPages} from '../src/pages.mjs';
const mixer={id:'mixer',sku:'L2-24524',name:'Betoneira CSM Max 400 L 1 traço 220 V',brand:'CSM',category:'betoneiras',categoryLabel:'Betoneiras',unit:'Unidade',saleUnit:'unit',price:498000,old:599000,stock:7,active:true,inStock:true,demo:false,reviewNotes:'private note',imageUrl:'/assets/product-placeholder.svg'};
test('authorized promotion exposes only the selected price when all other prices are hidden',()=>{
 const p=publicProduct(mixer,{showPrices:false}),other=publicProduct({...mixer,id:'other',sku:'OTHER'},{showPrices:false});
 assert.equal(p.price,498000);assert.equal(p.old,0);assert.equal(p.pricesHidden,false);assert.equal(p.badge,'Oferta');assert(!('reviewNotes' in p));
 assert.equal(other.price,null);assert.equal(other.old,0);assert.equal(other.pricesHidden,true);assert(!other.promotion);
 assert.equal(listing([other,p],{category:'ofertas'}).total,1);assert.equal(listing([other,p],{category:'ofertas'}).items[0].id,'mixer');
});
test('promotion ends when price, availability or identity changes',()=>{
 for(const change of [{price:499000},{stock:0},{stock:null},{active:false},{removedAt:1},{sku:'OTHER'},{brand:'Other'}]){
  const p=publicProduct({...mixer,...change},{showPrices:false});assert.equal(p.price,null);assert(!p.promotion);assert.equal(promotionHero([p]),'');
 }
 assert.equal(promotionHero([]),'');
});
test('payment restrictions accompany the advertised price in cards, cart, Babi and WhatsApp',()=>{
 const p=publicProduct(mixer,{showPrices:false}),text=csmCampaign.paymentText,delivery=csmCampaign.deliveryText;
 for(const html of [priceMarkup(p),cartItems([p],{mixer:2},{showPrices:false})]){assert(html.includes('4.980,00'));assert(html.includes(text));assert(html.includes(delivery));assert(!html.includes('5.990'));}
 const babi=publicBabiProduct(p,false);assert.equal(babi.price,498000);assert.equal(babi.promotion.paymentText,text);assert.equal(babi.promotion.deliveryText,delivery);
 assert(compareBabiProducts([p],false).rows.find(r=>r.label==='Preço').values[0].includes(text));
 const quote=quoteMessage({mixer:2},[p]);assert(quote.includes('Quantidade: 2 unidades'));assert(quote.includes('Preço promocional por unidade: R$'));assert(quote.includes(text));assert(quote.includes(delivery));
 const hidden=publicProduct({...mixer,sku:'OTHER'},{showPrices:false});assert.equal(publicBabiProduct(hidden,false).price,null);assert(!quoteMessage({mixer:1},[hidden]).includes('4.980'));
});
test('homepage promotion uses campaign art and links to the actual live product',()=>{
 const p=publicProduct({...mixer,imageUrl:'/media/products/photo.jpg'},{showPrices:false});const html=promotionHero([p]);
 for(const text of ['Betoneira CSM','400 litros','4.980,00','Dinheiro','Pix','Transferência bancária','/produto/mixer/','/assets/hero-betoneira-csm.png','Entrega somente em Araguaína'])assert(html.includes(text));
 assert(!html.includes('Imagem ilustrativa'));assert(!html.includes('cartão'));assert(!html.includes('parcel'));assert(!html.includes('5.990'));
 for(const products of [[p],[]]){const home=getPages(products,{path:'/',showPrices:false})[0].content;assert(!home.includes('hero-carousel'));assert(!home.includes('hero-ferramentas'));assert(!home.includes('hero-fasteners'));}
});
