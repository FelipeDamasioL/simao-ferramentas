import {ApiError} from './admin-security.mjs';
export function validateShipping(value,{saleUnit='unit'}={}){
 if(value===undefined)return undefined;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['mode','weightKg','heightCm','widthCm','lengthCm','basis','sourceUrl','notes','packaging'].includes(k))||!['consult','carrier','local'].includes(value.mode))throw new ApiError(400,'Confira a forma de entrega do produto.');
 const notes=String(value.notes||'').trim();if(notes.length>600)throw new ApiError(400,'A observação da embalagem deve ter até 600 caracteres.');
 if(value.mode!=='carrier')return {mode:value.mode,notes};
 if(saleUnit!=='unit')throw new ApiError(400,'Itens vendidos por kg ou metro precisam ter a embalagem conferida pela equipe para cotar o frete.');
 if(!['measured','manufacturer','estimated'].includes(value.basis))throw new ApiError(400,'Informe a origem do peso e das medidas.');
 const packaging=value.packaging||'protective';if(!['original','protective'].includes(packaging))throw new ApiError(400,'Confira o tipo de embalagem.');
 const sourceUrl=String(value.sourceUrl||'').trim();if(sourceUrl.length>500||sourceUrl&&!/^https:\/\/[^\s<>]+$/.test(sourceUrl))throw new ApiError(400,'Confira o link da fonte das medidas.');
 if(value.basis==='estimated'&&!notes||value.basis==='manufacturer'&&!sourceUrl)throw new ApiError(400,'Registre a fonte do fabricante ou a explicação da estimativa.');
 const limits={weightKg:[0.001,120],heightCm:[1,200],widthCm:[1,200],lengthCm:[1,200]};
 for(const [key,[min,max]] of Object.entries(limits))if(typeof value[key]!=='number'||!Number.isFinite(value[key])||value[key]<min||value[key]>max)throw new ApiError(400,'Informe peso em kg e medidas em cm, maiores que zero e dentro dos limites de envio.');
 return {mode:'carrier',...Object.fromEntries(Object.keys(limits).map(k=>[k,Math.round(value[k]*1000)/1000])),basis:value.basis,packaging,sourceUrl,notes};
}
export function shippingFromRow(row){try{return validateShipping(JSON.parse(row.shipping_json||'{"mode":"consult"}'),{saleUnit:row.sale_unit})||{mode:'consult'};}catch{return {mode:'consult'};}}
