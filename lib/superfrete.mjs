import {ApiError,readLimited} from './admin-security.mjs';
import {allowedServices} from './shipping-config.mjs';
export function normalizeRates(rows,services){
 if(!Array.isArray(rows))throw new ApiError(502,'A transportadora não retornou uma cotação válida. Tente novamente.');
 const options=[],seen=new Set();
 for(const row of rows){
  const id=String(row?.id),rawPrice=row?.price;
  if(!services.includes(id)||!allowedServices.has(id)||seen.has(id)||row.error||row.has_error||rawPrice===null||rawPrice===undefined||rawPrice==='')continue;
  const price=Number(rawPrice),max=Number(row.delivery_range?.max??row.delivery_time),min=Number(row.delivery_range?.min??row.delivery_time??max);
  if(!Number.isFinite(price)||price<=0||price>100000||!Number.isInteger(min)||!Number.isInteger(max)||min<0||max<min||max>365)continue;
  const known={'1':['Correios','PAC'],'2':['Correios','SEDEX'],'17':['Correios','Mini Envios'],'33':['J&T','Standard']}[id];
  seen.add(id);options.push({serviceId:id,carrier:known[0],name:known[1],priceCents:Math.round(price*100),minDays:min,maxDays:max});
 }
 return options.sort((a,b)=>a.priceCents-b.priceCents||a.maxDays-b.maxDays);
}
export async function calculateSuperfrete(settings,token,shipment,{fetcher=fetch}={}){
 const base=settings.environment==='production'?'https://api.superfrete.com':'https://sandbox.superfrete.com';
 let response,rows;
 try{
  // Workers supports manual redirects without an extra compatibility flag.
  // Never forward the authorization token to a redirect destination.
  response=await fetcher(base+'/api/v0/calculator',{method:'POST',redirect:'manual',headers:{Authorization:'Bearer '+token,'User-Agent':`SimaoFerramentas/1.0 (${settings.contactEmail})`,Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({from:{postal_code:settings.originPostalCode},to:{postal_code:shipment.postalCode},services:settings.services.join(','),options:{own_hand:false,receipt:false,insurance_value:shipment.insuranceValue,use_insurance_value:true},...(shipment.package?{package:shipment.package}:{products:shipment.products})}),signal:AbortSignal.timeout(12000)});
  if(response.status>=300&&response.status<400){await response.body?.cancel();throw new Error('Unexpected provider redirect');}
  rows=JSON.parse(new TextDecoder().decode(await readLimited(response,128000,{timeoutMs:12000})));
 }catch{throw new ApiError(503,'Não conseguimos consultar o frete agora. Tente novamente ou peça a cotação à equipe.');}
 if(response.status===401||response.status===403)throw new ApiError(503,'A conexão de frete precisa ser conferida pela loja. Consulte a equipe.');
 if(response.status===429){const e=new ApiError(429,'A transportadora recebeu muitas consultas. Aguarde um minuto.');e.retryAfter=60;throw e;}
 if(response.status===400){const keys=Object.keys(rows?.errors||{});if(keys.some(k=>k==='freight.calculator.no_result'||k==='package_dimensions_sum_or_weight'))return [];throw new ApiError(422,'Confira o CEP. Se estiver correto, a equipe precisa conferir esta embalagem.');}
 if(!response.ok)throw new ApiError(503,'O serviço de frete está temporariamente indisponível. Consulte a equipe.');
 return normalizeRates(rows,settings.services);
}
