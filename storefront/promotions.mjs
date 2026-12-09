// Explicitly authorized campaign. Changing the master price or hiding the item ends it.
export const csmCampaign=Object.freeze({
 sku:'L2-24524',priceCents:498000,label:'Oferta em destaque',
 paymentText:'Somente em dinheiro, Pix ou transferência bancária.',
 deliveryText:'Entrega somente em Araguaína.',
 publicPrice:true
});
export function promotionFor(product){
 if(product&&Object.hasOwn(product,'promotion'))return product.active!==false&&product.stock>0&&product.removedAt==null&&product.promotion&&(!product.promotion.endsAt||product.promotion.endsAt>Date.now())?product.promotion:null;
 return product?.sku===csmCampaign.sku&&product.brand==='CSM'&&product.active!==false&&product.removedAt==null&&Number.isFinite(product.stock)&&product.stock>0&&product.price===csmCampaign.priceCents?csmCampaign:null;
}
export function hasPublicPrice(product,showPrices=false){
 return Number.isInteger(product?.price)&&!product.pricesHidden&&(showPrices||!!promotionFor(product));
}
