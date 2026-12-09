import {shippingMarkup,syncShippingCart,shippingSelection,initShippingCart} from './shipping-cart.js';
import {couponMarkup,requestQuote,initQuoteBenefits,invalidateBenefits} from './quote-benefits.js';
import {initManagedBanners} from './managed-banners.js';
import {isWeight,isFractional,isLength,quantityLabel,quantitySymbol,defaultQuantity,validQuantity,roundedQuantity,quantityText,lineTotal,minQuantity,maxQuantity} from './quantities.mjs';
import './account-pages.js';
import './account-unlock.js';
import {initHeroCarousel} from './hero-carousel.js';
import {initMeasurementHelp} from './measurement-help.js?v=catalog-20261123';
import {initShopping,saveFavorite} from './shopping.js?v=catalog-20261123';
import {createCatalogClient,savedCart} from './catalog-client.mjs';
import {initSearchBox} from './search-box.js?v=catalog-20261123';
import {initDepartmentDirectory} from './department-directory.js';
import {initDepartmentMenu} from './department-menu.js';
import {icon,hydrateIcons} from './icons.mjs';
import {money,normalize,productCard,escapeHtml,imageSource,emptyCatalog} from './ui.mjs';
import {initAccountPanel} from './account-panel.js';
import {addQuoteItem,reconcileQuoteCart} from './quote-cart.mjs';
import {assertKitCart} from './toolbox-kits.mjs';
import {initToolboxDetails} from './toolbox-details.js';
import {storeContacts} from './store-contact.mjs';
import {openQuoteWindow} from './quote-window.mjs';
import {cartItems,cartSummary} from './cart-view.mjs';
import {hasPublicPrice} from './promotions.mjs';
// Assinatura pública do desenvolvedor, também disponível no código-fonte HTML.
console.info(
 '%cDesenvolvimento do site · Felipe Damasio Lima Varjão',
 'background:#20211e;color:#ffda24;font-size:14px;font-weight:bold;padding:8px 12px;border-radius:4px;',
 '\nGostou deste site? Quer um para o seu negócio? Fale comigo.'+
 '\nE-mail: felipedamasio697@gmail.com'+
 '\nWhatsApp: (63) 99297-1179 — https://wa.me/5563992971179'
);
const $=s=>document.querySelector(s),page=document.body.dataset.page;
const catalog=JSON.parse($('#catalog-data')?.textContent||'null')||{products:[],settings:{showPrices:false}},catalogClient=createCatalogClient(catalog),products=catalogClient.products,productMap=catalogClient.map;
let cart={},favorites=[],toastTimer,quoteSending=false,cartReady=false;
try{const saved=JSON.parse(localStorage.getItem('simao-demo-v1')||'{}');cart=savedCart(saved.cart);if(Array.isArray(saved.favorites))favorites=[...new Set(saved.favorites.filter(id=>typeof id==='string'))];}catch{}
function persist(){invalidateBenefits();syncShippingCart(cart);try{localStorage.setItem('simao-demo-v1',JSON.stringify({cart}));}catch{}}
function storeCartQuantity(id,n,report=false){const next={...cart,[id]:n};try{if(n>=(cart[id]||0))assertKitCart(next,products);cart=next;persist();return true;}catch(error){if(report)toast(error.message);return false;}}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2800);}
function updateCartCount(){const count=Object.keys(cart).length;document.querySelectorAll('.cart-counter').forEach(el=>el.textContent=count);$('.quote-cart-link')?.setAttribute('aria-label',`Carrinho de orçamento, ${count} ${count===1?'item':'itens'}`);}
async function refreshCatalog(force=true,extraIds=[]){
 await catalogClient.ensure([...Object.keys(cart),...extraIds],{force});
 cart=reconcileQuoteCart(cart,products);cartReady=true;persist();renderCart();updateCartCount();return catalog;
}
async function askBabi(question,state){
 const response=await fetch('/api/babi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,state}),signal:AbortSignal.timeout(25000)});
 const answer=await response.json();if(!response.ok)throw Error(answer.error||'Não consegui conferir os produtos agora.');return answer;
}
async function addToQuote(id,quantity){
 // Load all saved items before reconciling partial data, including other tabs.
 try{cart=savedCart(JSON.parse(localStorage.getItem('simao-demo-v1')||'{}').cart);}catch{}
 await refreshCatalog(true,[id]);const p=productMap.get(id);
 cart=addQuoteItem(cart,p,quantity,products);persist();renderCart();updateCartCount();toast('Produto adicionado ao carrinho de orçamento.');
}
function syncFavorites(){document.querySelectorAll('[data-favorite]').forEach(button=>{const p=productMap.get(button.dataset.favorite);if(!p)return;const selected=favorites.includes(p.id);button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',`${selected?'Remover dos':'Adicionar aos'} favoritos: ${p.name}`);if(button.classList.contains('detail-favorite'))button.innerHTML=icon('heart')+(selected?' Salvo nos favoritos':' Salvar nos favoritos');});}
function renderListing(){
 // Results, counts and pagination come from the server's full catalog.
 if(page==='search'){const query=new URLSearchParams(location.search).get('q')||'';$('#search').value=query;$('#page-search').value=query;}
}
function renderFavorites(){if(page!=='favorites')return;const chosen=products.filter(p=>favorites.includes(p.id));$('#favorites-grid').innerHTML=chosen.length?chosen.map(p=>productCard(p,{favorite:true})).join(''):`<div class="empty-state">${icon('heart')}<h2>Guarde suas próximas escolhas.</h2><p>Toque no coração de um produto para encontrá-lo aqui depois.</p><a class="button primary" href="/produtos/">Explorar produtos ${icon('arrow')}</a></div>`;}
function renderCart(){
 if(page!=='cart')return;if(!cartReady){$('#cart-items').innerHTML='<p role="status">Conferindo os produtos do seu carrinho…</p>';return;}const entries=products.filter(p=>cart[p.id]);
 const focused=document.activeElement,focusId=focused?.closest('.cart-row')?.querySelector('[data-cart-quantity]')?.dataset.cartQuantity,focusStep=focused?.dataset.qty?focused.dataset.step:null;
 $('#cart-page').classList.toggle('cart-is-empty',!entries.length);
 $('#cart-items').innerHTML=cartItems(entries,cart,catalog.settings);
 $('#cart-footer').innerHTML=cartSummary(entries.length,{sending:quoteSending,couponHtml:couponMarkup(),shippingHtml:shippingMarkup()});
 if(focusId){const rowInput=document.getElementById('cart-qty-'+focusId);const control=focusStep===null?rowInput:rowInput?.closest('.qty-control')?.querySelector('[data-step="'+focusStep+'"]');(control&&!control.disabled?control:rowInput)?.focus({preventScroll:true});}
}

document.addEventListener('click',async e=>{
 const target=e.target.closest('button,a');if(!target)return;
 if(target.dataset.favorite){const id=target.dataset.favorite;target.disabled=true;try{const removing=favorites.includes(id);await saveFavorite(id,!removing);favorites=removing?favorites.filter(value=>value!==id):[...favorites,id];syncFavorites();renderFavorites();toast(removing?'Produto removido dos favoritos.':'Produto salvo nos favoritos.');}catch(error){toast(error.message);}finally{target.disabled=false;}return;}
 if(target.dataset.add){target.disabled=true;try{const p=productMap.get(target.dataset.add),input=$('#detail-quantity');if(input&&!input.reportValidity())return;await addToQuote(p.id,input?Number(input.value):defaultQuantity(p));}catch(error){toast(error.message);}finally{target.disabled=false;}return;}
 if(target.hasAttribute('data-quote-store')){
  const store=storeContacts[Number(target.dataset.quoteStore)];if(!store||quoteSending)return;
  quoteSending=true;document.querySelectorAll('[data-quote-store]').forEach(button=>button.disabled=true);
  try{
   const result=await openQuoteWindow(async()=>{
    const before=JSON.stringify(cart);await refreshCatalog(true);
    if(before!==JSON.stringify(cart))throw Error('O estoque mudou. Confira as quantidades atualizadas e tente novamente.');
    if(!Object.keys(cart).length)return null;
    const checked=await requestQuote(cart,Number(target.dataset.quoteStore),{shipping:shippingSelection()});return checked.url;
   });
   const status=$('#quote-status');
   if(result&&status)status.innerHTML=result.opened?'O WhatsApp foi aberto em outra aba. Seu carrinho continua salvo.':`A nova aba não abriu. <a href="${escapeHtml(result.url)}" target="_blank" rel="noopener noreferrer">Abrir orçamento no WhatsApp em nova aba</a>.`;
  }catch(error){const status=$('#quote-status');if(status)status.textContent=error.message;else toast(error.message);}
  finally{quoteSending=false;document.querySelectorAll('[data-quote-store]').forEach(button=>button.disabled=false);}
  return;
 }
 if(target.dataset.qty){const id=target.dataset.qty,p=productMap.get(id);if(!p)return;const n=roundedQuantity(Math.max(minQuantity(p),Math.min(maxQuantity(p),(cart[id]||0)+Number(target.dataset.step))));if(storeCartQuantity(id,n,true)){updateCartCount();renderCart();}return;}
 if(target.dataset.remove){delete cart[target.dataset.remove];persist();updateCartCount();renderCart();}
});
if($('#sort')){$('#sort').value=new URLSearchParams(location.search).get('ordem')||'featured';if(!$('#sort').value)$('#sort').value='featured';}
$('#sort')?.addEventListener('change',()=>{const url=new URL(location.href);url.searchParams.set('ordem',$('#sort').value);url.searchParams.delete('pagina');location.assign(url.pathname+url.search);});
hydrateIcons();initDepartmentDirectory();initDepartmentMenu(document.querySelector('#menu-dialog'));renderListing();renderFavorites();renderCart();syncFavorites();updateCartCount();
initShopping({products,mergeCatalog:catalogClient.merge,ensureProducts:catalogClient.ensure,legacyFavorites:favorites,onFavorites:async ids=>{favorites=ids;syncFavorites();if(page==='favorites'){try{await catalogClient.ensure(ids,{force:true});renderFavorites();}catch(error){$('#favorites-grid').textContent=error.message;}}}});
initAccountPanel();
initToolboxDetails({products,onRender:syncFavorites});
initSearchBox(products,{search:async(query,signal)=>{const data=await catalogClient.query({q:query,suggest:'1'},{signal});return {items:data.products,total:data.pagination.total};}});
initHeroCarousel();initManagedBanners();initQuoteBenefits(()=>cart);initShippingCart(()=>cart);
initMeasurementHelp({catalog,onAdd:addToQuote,askBabi});
window.addEventListener('storage',async e=>{if(e.key!=='simao-demo-v1')return;try{cart=savedCart(JSON.parse(e.newValue||'{}').cart);updateCartCount();if(page==='cart')await refreshCatalog(true);}catch(error){toast(error.message);}});
if(page==='cart')refreshCatalog(true).catch(error=>{$('#cart-items').innerHTML='<p role="alert">'+escapeHtml(error.message)+'</p><button type="button" class="button primary" id="retry-cart">Tentar novamente</button>';$('#retry-cart').addEventListener('click',()=>location.reload());});
if(page==='search')$('#sort option[value="featured"]').textContent='Relevância';

// Save valid typed quantities immediately, including before a store button click.
$('#cart-items')?.addEventListener('input',e=>{const input=e.target.closest('[data-cart-quantity]');if(!input)return;const id=input.dataset.cartQuantity,p=productMap.get(id),n=Number(input.value);if(p&&input.validity.valid&&validQuantity(n,p)&&n<=maxQuantity(p))storeCartQuantity(id,n);});
$('#cart-items')?.addEventListener('change',e=>{const input=e.target.closest('[data-cart-quantity]');if(!input)return;const id=input.dataset.cartQuantity,p=productMap.get(id),n=Number(input.value);if(!p||!input.reportValidity()||!validQuantity(n,p)||n>maxQuantity(p)||!storeCartQuantity(id,n,true)){input.value=cart[id];return;}});
$('#detail-quantity')?.addEventListener('input',e=>{const p=productMap.get(document.body.dataset.product),summary=$('#weight-summary');if(!summary||!p)return;const n=Number(e.target.value);summary.textContent=validQuantity(n,p)&&n<=maxQuantity(p)?quantityText(n,p)+(hasPublicPrice(p,catalog.settings?.showPrices)?' · Total: '+money(lineTotal(p,n)):' · Preço confirmado pela loja'):(isLength(p)?'Informe o comprimento em metros, com até três casas decimais, dentro do estoque disponível.':'Informe pelo menos 0,1 kg (100 g), dentro do estoque disponível.');});
