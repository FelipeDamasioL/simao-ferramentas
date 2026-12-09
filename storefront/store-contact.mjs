import {escapeHtml as esc,imageSource} from './ui.mjs';
import {icon} from './icons.mjs';
import {productUrl} from './products.mjs';

export const storeContacts=[
 {name:'Loja 1 — Av. Cônego João Lima',phone:'(63) 3415-4500',whatsapp:'https://wa.me/556334154500'},
 {name:'Loja 2 — Rua das Gaivotas',phone:'(63) 3415-2930',whatsapp:'https://wa.me/556334152930'}
];

export function whatsappUrl(store,product=null){
 const message=product?`Olá! Gostaria de informações sobre este produto:\n${product.name}${product.sku?'\nCódigo: '+product.sku:''}${product.id?'\nhttps://simaoferramentas.com.br'+productUrl(product.id):''}`:'';
 return store.whatsapp+(message?'?text='+encodeURIComponent(message):'');
}
export function whatsappButton(store,product=null){
 const url=whatsappUrl(store,product);
 return `<a class="store-whatsapp-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp da ${store.name}: ${store.phone} (nova aba)">${icon('chat')}<span><strong>${store.name}</strong><small>WhatsApp · ${store.phone}</small></span>${icon('arrow')}</a>`;
}

export function productContacts(product){return `<div class="product-contacts"><p>Consulte preço e disponibilidade pelo WhatsApp:</p><div class="product-contact-links">${storeContacts.map(store=>whatsappButton(store,product)).join('')}</div></div>`;}
export function contactProductSummary(product){return product?`<div class="contact-product"><img src="${esc(imageSource(product))}" alt="" width="72" height="72"><div><span class="eyebrow">VOCÊ ESTÁ CONSULTANDO</span><a href="${productUrl(product.id)}">${esc(product.name)}</a>${product.sku?`<small>Código: ${esc(product.sku)}</small>`:''}<small>Este item já vai na mensagem do WhatsApp.</small></div></div>`:'';}
