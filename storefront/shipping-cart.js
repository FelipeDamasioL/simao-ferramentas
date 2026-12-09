import {escapeHtml as esc,money} from './ui.mjs';
let state={enabled:false,loaded:false,postalCode:'',result:null,serviceId:'',busy:false,message:''},revision=0,cartKey='',getCart=()=>({});
const key=cart=>JSON.stringify(Object.entries(cart).sort(([a],[b])=>a.localeCompare(b)));
const formatCep=value=>value.replace(/\D/g,'').slice(0,8).replace(/^(\d{5})(\d)/,'$1-$2');
const deadline=o=>o.minDays===o.maxDays?`${o.maxDays} dias úteis`:`${o.minDays} a ${o.maxDays} dias úteis`;
export function shippingMarkup(){
 if(!state.loaded||!state.enabled)return '';
 const options=state.result?.status==='quoted'?state.result.options:[],expired=state.result?.expiresAt<=Date.now();
 return `<section class="cart-shipping" aria-labelledby="shipping-title"><h3 id="shipping-title">Entrega no seu endereço</h3><p>Informe seu CEP para consultar preço e prazo.</p><label for="shipping-cep">CEP de entrega</label><div class="shipping-cep-row"><input id="shipping-cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9" value="${esc(state.postalCode)}"><button type="button" data-shipping-calculate ${state.busy?'disabled':''}>${state.busy?'Consultando…':'Calcular'}</button></div><div id="shipping-feedback" role="status" aria-live="polite">${esc(state.message)}</div>${options.length&&!expired?`<fieldset class="shipping-options"><legend>Escolha uma opção</legend>${options.map((o,i)=>`<label class="shipping-option"><input type="radio" name="shipping-option" value="${esc(o.serviceId)}" ${o.serviceId===state.serviceId?'checked':''}><span><strong>${esc(o.carrier+' · '+o.name)}</strong><span>${esc(deadline(o))} após a postagem</span>${i===0?'<small>Menor preço</small>':''}</span><b>${money(o.priceCents)}</b></label>`).join('')}<label class="shipping-option shipping-manual"><input type="radio" name="shipping-option" value="" ${!state.serviceId?'checked':''}><span>Prefiro combinar a entrega com a loja</span></label></fieldset><p class="shipping-note">Frete estimado, válido por 15 minutos. ${state.result.estimated?'Peso e embalagem estimados; a equipe confere antes de contratar.':'A equipe confirma a embalagem e o prazo antes da postagem.'} O frete escolhido acompanha seu orçamento.</p>`:''}${expired?'<p class="shipping-note">Cotação vencida. Calcule novamente.</p>':''}</section>`;
}
function render(){const root=document.querySelector('#cart-shipping-slot');if(root)root.innerHTML=shippingMarkup();}
export function syncShippingCart(cart){const current=key(cart);if(current===cartKey)return;cartKey=current;revision++;state.result=null;state.serviceId='';state.busy=false;if(state.postalCode)state.message='O carrinho mudou. Calcule o frete novamente.';render();}
export function shippingSelection(){
 if(!state.enabled||!state.postalCode)return undefined;
 const postalCode=state.postalCode.replace(/\D/g,'');if(postalCode.length!==8)throw Error('Confira o CEP informado para a entrega.');
 if(state.serviceId){if(!state.result||state.result.expiresAt<=Date.now())throw Error('A cotação de frete venceu. Calcule novamente.');return {postalCode,quoteId:state.result.quoteId,serviceId:state.serviceId};}
 return {postalCode};
}
export function initShippingCart(readCart){
 if(!document.querySelector('#cart-footer'))return;getCart=readCart;cartKey=key(getCart());
 fetch('/api/shipping/status',{credentials:'same-origin',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():{enabled:false}).then(data=>{state.enabled=!!data.enabled;state.loaded=true;render();}).catch(()=>{state.loaded=true;});
 document.querySelector('#cart-footer').addEventListener('input',event=>{if(event.target.id!=='shipping-cep')return;state.postalCode=formatCep(event.target.value);event.target.value=state.postalCode;state.result=null;state.serviceId='';state.busy=false;state.message='';revision++;const options=document.querySelector('.shipping-options');if(options)options.remove();const feedback=document.querySelector('#shipping-feedback');if(feedback)feedback.textContent='';const button=document.querySelector('[data-shipping-calculate]');if(button){button.disabled=false;button.textContent='Calcular';}});
 document.querySelector('#cart-footer').addEventListener('change',event=>{if(event.target.name==='shipping-option')state.serviceId=event.target.value;});
 async function calculate(){
  if(state.busy)return;const postalCode=state.postalCode.replace(/\D/g,'');if(postalCode.length!==8){state.message='Informe um CEP com 8 dígitos.';render();return;}
  syncShippingCart(getCart());const seq=++revision,requestKey=key(getCart());state.busy=true;state.result=null;state.serviceId='';state.message='Consultando as transportadoras…';render();
  try{const response=await fetch('/api/shipping/quote',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({postalCode,items:Object.entries(getCart()).map(([productId,quantity])=>({productId,quantity}))}),signal:AbortSignal.timeout(25000)});const data=await response.json();if(seq!==revision||requestKey!==key(getCart()))return;if(!response.ok)throw Error(data.error||'Não conseguimos consultar o frete.');state.result=data;state.message=data.status==='quoted'?'Escolha o frete ou combine a entrega com a loja.':data.message;}
  catch(error){if(seq!==revision)return;state.message=error.name==='TimeoutError'?'A consulta demorou. Tente novamente ou combine a entrega com a loja.':error.message;}
  finally{if(seq===revision){state.busy=false;render();}}
 }
 document.querySelector('#cart-footer').addEventListener('click',e=>{if(e.target.closest('[data-shipping-calculate]'))calculate();});
 document.querySelector('#cart-footer').addEventListener('keydown',e=>{if(e.target.id==='shipping-cep'&&e.key==='Enter'){e.preventDefault();calculate();}});
}
