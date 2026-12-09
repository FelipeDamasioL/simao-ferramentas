import {api,json,readJson,requireSameOrigin,ApiError,masterIdentity} from './admin-security.mjs';
import {strictObject} from './customer-validation.mjs';
import {rateLimit} from './account-rate-limit.mjs';
import {digest} from './account-crypto.mjs';
import {readShippingConfig,publicConfig,writeShippingConfig,decryptToken} from './shipping-config.mjs';
import {calculateSuperfrete} from './superfrete.mjs';
import {toProduct} from './catalog.mjs';
import {readMarketing,applyPromotions,uuid} from './marketing.mjs';
import {validQuantity,maxQuantity,lineTotal} from '../storefront/quantities.mjs';
import {kitComponentSkus,resolveToolboxKits,kitCartConflict} from '../storefront/toolbox-kits.mjs';
import {csmCampaign} from '../storefront/promotions.mjs';

export function postalCode(value){if(typeof value!=='string'||value.length>12)throw new ApiError(400,'Informe um CEP com 8 dígitos.');const cep=value.replace(/[.\-\s]/g,'');if(!/^\d{8}$/.test(cep)||/^0{8}$/.test(cep))throw new ApiError(400,'Informe um CEP com 8 dígitos.');return cep;}
export function validateShippingItems(items){
 if(!Array.isArray(items)||!items.length||items.length>100)throw new ApiError(400,'Confira os produtos do carrinho.');
 const cart={};for(const item of items){strictObject(item,['productId','quantity']);if(!uuid(item.productId)||Object.hasOwn(cart,item.productId)||typeof item.quantity!=='number'||!Number.isFinite(item.quantity)||item.quantity<=0)throw new ApiError(400,'Confira os produtos e as quantidades.');cart[item.productId]=item.quantity;}return cart;
}
export async function shippingProducts(env,items){
 const cart=validateShippingItems(items),ids=Object.keys(cart),{results:rows}=await env.DB.prepare('SELECT * FROM products WHERE active=1 AND removed_at IS NULL AND id IN ('+ids.map(()=>'?').join(',')+')').bind(...ids).all();
 const original=rows.map(row=>toProduct(row)),skus=kitComponentSkus(original);let all=original;
 if(skus.length){const {results}=await env.DB.prepare('SELECT * FROM products WHERE active=1 AND removed_at IS NULL AND sku IN ('+skus.map(()=>'?').join(',')+')').bind(...skus).all();all=[...new Map([...original,...results.map(row=>toProduct(row))].map(p=>[p.id,p])).values()];}
 const rules=await readMarketing(env.DB),now=Date.now(),byId=new Map(resolveToolboxKits(all).map(p=>[p.id,p]));
 const products=ids.map(id=>{const p=byId.get(id);if(!p||!validQuantity(cart[id],p)||cart[id]>maxQuantity(p))throw new ApiError(409,'O estoque mudou. Confira as quantidades no carrinho.');return applyPromotions(p,rules,now);});
 if(kitCartConflict(cart,all))throw new ApiError(409,'Confira as quantidades das caixas e das ferramentas avulsas no carrinho.');
 return {cart,products};
}
export function prepareShipment(products,cart){
 const pending=products.filter(p=>p.sku===csmCampaign.sku||p.shipping?.mode!=='carrier'||p.saleUnit!=='unit'||!Number.isInteger(p.price)||!Number.isInteger(cart[p.id]));
 if(pending.length)return {pending:pending.map(p=>({id:p.id,name:p.name,reason:p.sku===csmCampaign.sku||p.shipping?.mode==='local'?'Entrega local ou retirada combinada com a equipe.':p.saleUnit!=='unit'?'Embalagem da quantidade por kg ou metro a confirmar.':'A equipe precisa conferir a embalagem ou o valor deste item.'}))};
 if(products.reduce((n,p)=>n+cart[p.id],0)>500)return {pending:[{name:'Este volume de produtos',reason:'A equipe precisa organizar os volumes antes de cotar.'}]};
 const parcels=products.map(p=>({quantity:cart[p.id],weight:p.shipping.weightKg,height:p.shipping.heightCm,width:p.shipping.widthCm,length:p.shipping.lengthCm}));
 const common={insuranceValue:products.reduce((sum,p)=>sum+lineTotal(p,cart[p.id]),0)/100,estimated:products.some(p=>p.shipping.basis==='estimated')};
 // A single researched parcel is already packed, including its envelope/tare.
 // Sending it as products makes the provider calculate another outer box.
 if(parcels.length===1&&parcels[0].quantity===1){const {quantity,...packed}=parcels[0];return {...common,package:packed};}
 const originals=products.filter(p=>p.shipping.packaging==='original');
 if(originals.length)return {pending:originals.map(p=>({id:p.id,name:p.name,reason:'Caixa original enviada separadamente. A equipe confere o frete dos vários volumes, sem acrescentar outra caixa.'}))};
 return {...common,products:parcels};
}
export function shipmentFingerprint(products,cart,version){return digest(JSON.stringify({packingVersion:2,version,items:products.map(p=>({id:p.id,sku:p.sku,quantity:cart[p.id],price:p.price,stock:p.stock,shipping:p.shipping,version:p.version,promotion:p.promotion?.id||null})).sort((a,b)=>a.id.localeCompare(b.id))}));}
function publicQuote(row){return {status:'quoted',quoteId:row.id,postalCode:row.postal_code,expiresAt:row.expires_at,...JSON.parse(row.result_json)};}
export function shippingStatus(request,env){return api(async()=>{const c=await readShippingConfig(env.DB);return json({enabled:c.settings.enabled&&c.settings.environment==='production'&&!!c.encrypted&&!!c.testedAt});});}
export function shippingQuoteApi(request,env,{fetcher=fetch}={}){return api(async()=>{
 requireSameOrigin(request);const body=await readJson(request);strictObject(body,['items','postalCode']);const cep=postalCode(body.postalCode);validateShippingItems(body.items);
 await rateLimit(env,'shipping-ip',request.headers.get('cf-connecting-ip')||'unknown',20,900);
 const c=await readShippingConfig(env.DB);if(!c.settings.enabled||c.settings.environment!=='production'||!c.encrypted||!c.testedAt)return json({status:'manual',message:'A equipe da loja confirma o frete para este CEP. Inclua o CEP no seu orçamento.'});
 const {cart,products}=await shippingProducts(env,body.items),shipment=prepareShipment(products,cart);
 if(shipment.pending)return json({status:'manual',message:'Este carrinho precisa de uma cotação de entrega pela equipe.',pending:shipment.pending});
 const fingerprint=shipmentFingerprint(products,cart,c.version),now=Date.now();
 const prior=await env.DB.prepare('SELECT * FROM shipping_quotes WHERE fingerprint=? AND postal_code=? AND expires_at>? ORDER BY expires_at DESC LIMIT 1').bind(fingerprint,cep,now).first();if(prior)return json(publicQuote(prior));
 await rateLimit(env,'shipping-provider','all',300,3600);
 const options=await calculateSuperfrete(c.settings,decryptToken(env,c.encrypted),{...shipment,postalCode:cep},{fetcher});
 if(!options.length)return json({status:'manual',message:'Não encontramos frete automático para este carrinho e CEP. A equipe pode conferir outras opções.'});
 const result={options,estimated:shipment.estimated,originStoreIndex:c.settings.originStoreIndex,originPostalCode:c.settings.originPostalCode};
 const row={id:crypto.randomUUID(),fingerprint,postal_code:cep,result_json:JSON.stringify(result),created_at:now,expires_at:now+15*60000};
 await env.DB.prepare('DELETE FROM shipping_quotes WHERE expires_at<=?').bind(now).run();
 await env.DB.prepare('INSERT INTO shipping_quotes(id,fingerprint,postal_code,result_json,created_at,expires_at) VALUES(?,?,?,?,?,?)').bind(row.id,fingerprint,cep,row.result_json,now,row.expires_at).run();
 return json(publicQuote(row));
});}
export async function resolveShippingSelection(env,input,products,cart){
 if(input===undefined||input===null)return null;
 strictObject(input,['postalCode','quoteId','serviceId']);const cep=postalCode(input.postalCode);
 if(!input.quoteId&&!input.serviceId)return {postalCode:cep,status:'manual'};
 if(!uuid(input.quoteId)||typeof input.serviceId!=='string')throw new ApiError(400,'Confira a opção de frete.');
 const row=await env.DB.prepare('SELECT * FROM shipping_quotes WHERE id=?').bind(input.quoteId).first(),c=await readShippingConfig(env.DB);
 if(!c.settings.enabled||c.settings.environment!=='production'||!c.encrypted||!c.testedAt||!row||row.expires_at<=Date.now()||row.postal_code!==cep||row.fingerprint!==shipmentFingerprint(products,cart,c.version))throw new ApiError(409,'A cotação de frete venceu ou o carrinho mudou. Calcule o frete novamente.');
 const data=JSON.parse(row.result_json),option=data.options.find(o=>o.serviceId===input.serviceId);if(!option)throw new ApiError(400,'Escolha uma opção de frete válida.');
 return {status:'quoted',postalCode:cep,...option,estimated:data.estimated,originStoreIndex:data.originStoreIndex,originPostalCode:data.originPostalCode,expiresAt:row.expires_at,quoteId:row.id};
}
export function shippingMessage(shipping){if(!shipping)return '';const cep=shipping.postalCode.slice(0,5)+'-'+shipping.postalCode.slice(5);if(shipping.status==='manual')return '\n\nEntrega para o CEP '+cep+': por favor, cotem o frete.';return '\n\nFrete estimado para o CEP '+cep+':\n'+shipping.carrier+' — '+shipping.name+'\nValor: '+(shipping.priceCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+'\nPrazo: '+(shipping.minDays===shipping.maxDays?shipping.maxDays:shipping.minDays+' a '+shipping.maxDays)+' dias úteis após a postagem.\nOrigem: Loja '+(shipping.originStoreIndex+1)+' — '+shipping.originPostalCode+'.\n'+(shipping.estimated?'Peso e embalagem estimados; conferir antes de contratar. ':'')+'Cotação sujeita à confirmação da equipe; etiqueta ainda não contratada.';}
export function adminShippingApi(request,env,action='settings',{fetcher=fetch}={}){return api(async()=>{
 const actor=await masterIdentity(request,env);if(request.method!=='GET')requireSameOrigin(request);
 if(action==='settings'&&request.method==='GET')return json(publicConfig(await readShippingConfig(env.DB)));
 if(action==='settings'&&request.method==='POST')return json(await writeShippingConfig(env,actor,await readJson(request)));
 if(action==='test'){
  const body=await readJson(request);strictObject(body,['postalCode']);const cep=postalCode(body.postalCode);
  await rateLimit(env,'shipping-test',actor,10,900);const c=await readShippingConfig(env.DB);if(!c.encrypted)throw new ApiError(400,'Salve o token antes de testar.');
  const options=await calculateSuperfrete(c.settings,decryptToken(env,c.encrypted),{postalCode:cep,insuranceValue:100,package:{height:12,width:15,length:20,weight:2.5}},{fetcher});
  if(!options.length)throw new ApiError(422,'A conexão respondeu, mas não trouxe serviços para o pacote de teste. Confira os serviços e o CEP.');
  const testedAt=Date.now(),result=await env.DB.prepare('UPDATE shipping_settings SET tested_at=? WHERE id=1 AND version=?').bind(testedAt,c.version).run();if(result.meta.changes!==1)throw new ApiError(409,'A configuração mudou durante o teste. Tente novamente.');
  return json({options,environment:c.settings.environment,testedAt,message:'Conexão conferida com pacote de teste: 2,5 kg; 20 × 15 × 12 cm; valor declarado R$ 100. Nenhuma etiqueta foi comprada.'});
 }
 throw new ApiError(404,'Operação de frete não encontrada.');
});}
