import {escapeHtml as esc,money} from './ui.mjs';
let couponCode='',revision=0,timer,benefit=null,message='Entre na sua conta para usar descontos exclusivos.';
try{couponCode=sessionStorage.getItem('simao-coupon')||'';}catch{}
export function couponMarkup(){return `<section class="quote-benefits"><label for="quote-coupon">Tem um cupom?</label><div class="quote-coupon-row"><input id="quote-coupon" value="${esc(couponCode)}" maxlength="32" autocomplete="off" placeholder="Código do cupom"><button type="button" data-check-coupon>Aplicar</button><button type="button" data-clear-coupon aria-label="Retirar cupom">×</button></div><p id="coupon-status" role="status">${esc(message)}</p><a href="/minha-conta/">Minha conta e benefícios</a></section>`;}
function show(){const node=document.querySelector('#coupon-status');if(node)node.textContent=message;}
function saveCode(value){couponCode=value.trim().toUpperCase();try{sessionStorage.setItem('simao-coupon',couponCode);}catch{}revision++;benefit=null;message='Confira o benefício antes de enviar.';show();}
export async function requestQuote(cart,storeIndex,{preview=false,shipping}={}){
 const response=await fetch('/api/quote',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:Object.entries(cart).map(([productId,quantity])=>({productId,quantity})),couponCode,storeIndex,preview,...(!preview&&shipping?{shipping}:{})}),signal:AbortSignal.timeout(20000)});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Não foi possível conferir o orçamento.');return data;
}
function describe(data){const b=data.benefit;if(!b)return data.message;return `${b.title}${b.code?' · '+b.code:''}: ${b.type==='percent'?b.value+'% de desconto':money(b.value)+' de desconto'} nos itens elegíveis. ${b.savingsCents!==null?'Desconto calculado: '+money(b.savingsCents)+'. ':'Valor final confirmado pela loja. '}${b.endsAt?'Válido até '+new Date(b.endsAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})+' (Brasília). ':''}Não cumulativo com promoções. Conferido novamente ao enviar.`;}
export function invalidateBenefits(){revision++;benefit=null;message='Benefícios serão conferidos ao enviar o orçamento.';show();}
export function initQuoteBenefits(getCart){
 if(!document.querySelector('#cart-footer'))return;
 async function check(){const cart=getCart(),seq=++revision;if(!Object.keys(cart).length)return;message='Conferindo benefícios…';show();try{const data=await requestQuote(cart,0,{preview:true});if(seq!==revision)return;benefit=data.benefit;message=describe(data);}catch(e){if(seq!==revision)return;benefit=null;message=e.message;}show();}
 document.querySelector('#cart-footer').addEventListener('input',e=>{if(e.target.id==='quote-coupon'){clearTimeout(timer);saveCode(e.target.value);}});
 document.querySelector('#cart-footer').addEventListener('keydown',e=>{if(e.target.id==='quote-coupon'&&e.key==='Enter'){e.preventDefault();check();}});
 document.querySelector('#cart-footer').addEventListener('click',e=>{if(e.target.closest('[data-check-coupon]'))check();if(e.target.closest('[data-clear-coupon]')){saveCode('');document.querySelector('#quote-coupon').value='';check();}});
 check();
}
