import {resolveShippingSelection,shippingMessage} from './shipping-api.mjs';
import {api,json,readJson,requireSameOrigin,ApiError} from './admin-security.mjs';
import {strictObject} from './customer-validation.mjs';
import {readSession} from './account-session.mjs';
import {rateLimit} from './account-rate-limit.mjs';
import {readMarketing,ruleLive,applyPromotions,uuid} from './marketing.mjs';
import {toProduct} from './catalog.mjs';
import {publicProduct,readCatalogSettings} from './catalog-settings.mjs';
import {validQuantity,maxQuantity,lineTotal} from '../storefront/quantities.mjs';
import {quoteMessage} from '../storefront/quote-cart.mjs';
import {storeContacts} from '../storefront/store-contact.mjs';
import {kitComponentSkus,resolveToolboxKits,kitCartConflict} from '../storefront/toolbox-kits.mjs';
export function benefitFor(products,cart,rules,{customerId=null,code='',now=Date.now()}={}){
 let coupon=null;if(code){coupon=rules.find(r=>r.kind==='coupon'&&r.data.code===code);if(!coupon||!ruleLive(coupon.data,now)||coupon.data.customerId&&coupon.data.customerId!==customerId)throw new ApiError(400,'Cupom inválido, vencido ou indisponível para esta conta.');}
 const candidates=[...(coupon?[coupon]:[]),...rules.filter(r=>r.kind==='customer'&&r.data.customerId===customerId&&customerId&&ruleLive(r.data,now))];
 let best=null;
 for(const r of candidates){const d=r.data,eligible=products.filter(p=>!p.promotion&&(!d.productIds.length||d.productIds.includes(p.id)));if(!eligible.length)continue;
  const complete=eligible.every(p=>Number.isInteger(p.price)),subtotal=complete?eligible.reduce((s,p)=>s+lineTotal(p,cart[p.id]),0):null;
  // Unknown prices never become a fabricated monetary quote. Percentage conditions can still be relayed.
  const savings=subtotal===null?null:Math.min(subtotal,d.discountType==='percent'?Math.round(subtotal*d.value/100):d.value);
  if(complete&&savings<=0)continue;
  const item={ruleId:r.id,kind:r.kind,title:d.title,code:d.code||null,type:d.discountType,value:d.value,endsAt:d.endsAt,productIds:eligible.map(p=>p.id),savingsCents:savings};
  if(!best||(savings!==null&&savings>(best.savingsCents??-1))||(savings===null&&best.savingsCents===null&&r.kind==='coupon'))best=item;
 }
 if(coupon&&!best)throw new ApiError(400,'Este cupom não se aplica aos itens do carrinho. Itens em promoção não acumulam descontos.');
 return best;
}
export function publicBenefit(benefit,products){if(!benefit)return null;const hidden=products.filter(p=>benefit.productIds.includes(p.id)).some(p=>p.pricesHidden||p.price===null);const {savingsCents,...rest}=benefit;return {...rest,savingsCents:hidden?null:savingsCents};}
export function quoteApi(request,env){return api(async()=>{
 requireSameOrigin(request);const body=await readJson(request);strictObject(body,['items','couponCode','storeIndex','preview','shipping']);
 if(!Array.isArray(body.items)||body.items.length<1||body.items.length>100||!Number.isInteger(body.storeIndex)||!storeContacts[body.storeIndex]||typeof body.couponCode!=='string'||body.couponCode.length>32||typeof body.preview!=='boolean')throw new ApiError(400,'Confira os itens e a loja do orçamento.');
 const code=body.couponCode.trim().toUpperCase();if(code&&!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(code))throw new ApiError(400,'Confira o código do cupom.');
 await rateLimit(env,'quote-ip',request.headers.get('cf-connecting-ip')||'unknown',60,900);
 const session=await readSession(request,env);if(session?.mustChangePassword)throw new ApiError(403,'Crie sua nova senha em Minha conta antes de continuar.');
 const customerId=session?.kind==='customer'?session.id:null,cart={},products=[],rules=await readMarketing(env.DB),settings=await readCatalogSettings(env.DB),now=Date.now();
 for(const item of body.items){strictObject(item,['productId','quantity']);if(!uuid(item.productId)||Object.hasOwn(cart,item.productId))throw new ApiError(400,'Confira os produtos do carrinho.');cart[item.productId]=item.quantity;}
 const {results:rows}=await env.DB.prepare('SELECT * FROM products WHERE active=1 AND removed_at IS NULL AND id IN ('+body.items.map(()=>'?').join(',')+')').bind(...body.items.map(i=>i.productId)).all();
 const original=rows.map(row=>toProduct(row)),componentSkus=kitComponentSkus(original);
 let allProducts=original;
 if(componentSkus.length){const {results:components}=await env.DB.prepare('SELECT * FROM products WHERE active=1 AND removed_at IS NULL AND sku IN ('+componentSkus.map(()=>'?').join(',')+')').bind(...componentSkus).all();allProducts=[...new Map([...original,...components.map(row=>toProduct(row))].map(p=>[p.id,p])).values()];}
 const byId=new Map(resolveToolboxKits(allProducts).map(p=>[p.id,p]));
 for(const item of body.items){const source=byId.get(item.productId);if(!source)throw new ApiError(409,'Um produto saiu da loja. Atualize o carrinho.');const p=applyPromotions(source,rules,now);if(!validQuantity(item.quantity,p)||item.quantity>maxQuantity(p))throw new ApiError(409,'O estoque mudou. Confira a quantidade de '+p.name+'.');cart[p.id]=item.quantity;products.push(p);}
 const conflict=kitCartConflict(cart,allProducts);if(conflict)throw new ApiError(409,'As caixas e os itens avulsos compartilham o estoque. Reduza a quantidade: '+conflict.name+'.');
 const benefit=benefitFor(products,cart,rules,{customerId,code,now}),visible=products.map(p=>publicProduct(p,settings)),shown=publicBenefit(benefit,visible);
 if(body.preview)return json({benefit:shown,message:shown?'Benefício conferido. Será validado novamente ao enviar.':'Nenhum benefício aplicado. Entre na sua conta para consultar descontos exclusivos.'});
 const shipping=await resolveShippingSelection(env,body.shipping,products,cart);
 const id=crypto.randomUUID(),expiry=Math.min(now+30*60000,...[benefit?.endsAt,shipping?.expiresAt,...products.map(p=>p.promotion?.endsAt)].filter(Boolean));
 const fmt=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),validUntil=new Date(expiry).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
 const benefitText=shown?'\n\nBenefício: '+shown.title+(shown.code?' (cupom '+shown.code+')':' — exclusivo da minha conta')+'\nCondição: '+(shown.type==='percent'?shown.value+'% de desconto':fmt(shown.value)+' de desconto no conjunto de itens elegíveis')+'\nItens elegíveis: '+visible.filter(p=>shown.productIds.includes(p.id)).map(p=>p.sku).join(', ')+(shown.savingsCents!==null?'\nDesconto calculado: '+fmt(shown.savingsCents):'\nValor final a confirmar com a loja.')+'\nNão cumulativo com outras promoções.':'';
 const message=quoteMessage(cart,visible)+benefitText+shippingMessage(shipping)+'\n\nReferência do orçamento: '+id+'\nCondições conferidas até '+validUntil+' (horário de Brasília).';
 const snapshot={customerName:session?.kind==='customer'?session.profile?.name:null,items:visible.map(p=>({id:p.id,sku:p.sku,name:p.name,quantity:cart[p.id],saleUnit:p.saleUnit,price:p.price,...(p.kitItems?{kitItems:p.kitItems}:{} )})),benefit:shown,shipping,message};
 await env.DB.prepare('INSERT INTO quote_requests(id,customer_id,store_index,snapshot_json,created_at,expires_at) VALUES(?,?,?,?,?,?)').bind(id,customerId,body.storeIndex,JSON.stringify(snapshot),now,expiry).run();
 return json({id,benefit:shown,message,url:storeContacts[body.storeIndex].whatsapp+'?text='+encodeURIComponent(message),expiresAt:expiry});
});}
