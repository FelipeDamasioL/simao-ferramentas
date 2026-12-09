import {validQuantity,minQuantity,maxQuantity,roundedQuantity,quantityText} from './quantities.mjs';
import {availableProduct} from './babi-guide.mjs';
import {promotionFor} from './promotions.mjs';
import {productUrl} from './products.mjs';
import {assertKitCart} from './toolbox-kits.mjs';
export function addQuoteItem(cart,product,quantity,products=[]){
 if(!availableProduct(product))throw Error('Esse item está sem estoque confirmado. Consulte a loja.');
 if(!validQuantity(quantity,product))throw Error('Confira a quantidade informada.');
 const total=roundedQuantity((cart[product.id]||0)+quantity);
 if(total>maxQuantity(product))throw Error('A quantidade total no carrinho ultrapassa o saldo disponível de '+quantityText(maxQuantity(product),product)+'.');
 const next={...cart,[product.id]:total};if(products.length)assertKitCart(next,products);return next;
}
export function reconcileQuoteCart(cart,products){
 const result={},byId=new Map(products.map(p=>[p.id,p]));
 for(const [id,qty] of Object.entries(cart||{})){const p=byId.get(id);if(availableProduct(p)&&validQuantity(qty,p)&&maxQuantity(p)>=minQuantity(p))result[id]=Math.min(qty,maxQuantity(p));}
 return result;
}
export function quoteMessage(cart,products){
 const rows=products.filter(p=>cart[p.id]);
 return 'Olá! Gostaria de um orçamento para estes produtos:\n\n'+rows.map(p=>{
  const n=cart[p.id],quantity=p.saleUnit==='kg'||p.saleUnit==='m'?quantityText(n,p):`${n.toLocaleString('pt-BR')} ${n===1?'unidade':'unidades'}`;
  const contents=p.kitItems?.length?'\nConteúdo para '+n+' '+(n===1?'kit':'kits')+':\n'+p.kitItems.map(i=>'- '+(i.quantity*n)+' × '+i.name+' ['+i.sku+']').join('\n'):'';
  return `${p.name}\nQuantidade: ${quantity}${p.unit==='Par'?' (cada unidade = 1 par)':p.kitItems?.length?' (cada unidade = 1 kit)':''}\nCódigo: ${p.sku}${contents}${!p.pricesHidden&&promotionFor(p)?'\nPreço promocional por '+(p.saleUnit==='m'?'metro':p.saleUnit==='kg'?'kg':'unidade')+': '+(p.price/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+'\n'+promotionFor(p).paymentText+'\n'+promotionFor(p).deliveryText:''}\nhttps://simaoferramentas.com.br${productUrl(p.id)}`;
 }).join('\n\n')+'\n\nPor favor, confirmem preço, disponibilidade e condições de entrega/retirada.';
}
