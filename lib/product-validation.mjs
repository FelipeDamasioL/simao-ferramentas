import {validQuantity,isFractional,quantitySymbol} from '../storefront/quantities.mjs';
import {validateShipping} from './product-shipping.mjs';
import {ApiError} from './admin-security.mjs';
const categories=new Set(['parafusos','eletricas','manuais','acessorios']);
const fields=new Set(['sku','name','brand','category','unit','description','priceCents','comparePriceCents','stock','active','imageUrl','imageIllustrative','saleUnit','reviewNotes','version','shipping']);
const localImages=new Set(['/assets/product-placeholder.svg',...['furadeira','parafusos','alicate','brocas'].map(x=>`/assets/${x}.png`)]);
export function validImageUrl(value){return typeof value==='string'&&(localImages.has(value)||/^\/media\/products\/[a-f0-9-]{36}\.(png|jpg|webp)$/.test(value));}
export function validateProduct(input,{updating=false,categoryIds=categories}={}){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!fields.has(k)))throw new ApiError(400,'O formulário contém campos inválidos.');
 const text=(key,min,max)=>{if(typeof input[key]!=='string')throw new ApiError(400,`Preencha ${key}.`);const value=input[key].trim();if(value.length<min||value.length>max)throw new ApiError(400,`Confira o campo ${key}.`);return value;};
 const value={sku:text('sku',1,64).toUpperCase(),name:text('name',3,160),brand:input.brand===undefined?undefined:text('brand',0,80),reviewNotes:input.reviewNotes===undefined?undefined:text('reviewNotes',0,4000),category:input.category,unit:text('unit',1,80),saleUnit:input.saleUnit??'unit',description:text('description',0,4000),priceCents:input.priceCents,comparePriceCents:input.comparePriceCents,stock:input.stock,active:input.active,imageUrl:input.imageUrl};
 if(!/^[A-Z0-9][A-Z0-9._/-]*$/.test(value.sku))throw new ApiError(400,'Use letras, números, ponto, barra ou hífen no código do produto.');
 if(!categoryIds.has(value.category))throw new ApiError(400,'Escolha uma categoria válida.');
 if(value.priceCents!==null&&(!Number.isInteger(value.priceCents)||value.priceCents<1||value.priceCents>1000000000))throw new ApiError(400,'Informe um preço válido, maior que zero.');
 if(!Number.isInteger(value.comparePriceCents)||value.comparePriceCents<0||value.comparePriceCents>1000000000||(value.comparePriceCents>0&&(value.priceCents===null||value.comparePriceCents<value.priceCents)))throw new ApiError(400,'O preço anterior deve ser maior ou igual ao preço atual.');
 if(!['unit','kg','m'].includes(value.saleUnit))throw new ApiError(400,'Escolha venda por unidade, kg ou metro.');
 if(value.stock!==null&&!validQuantity(value.stock,value,{zero:true}))throw new ApiError(400,isFractional(value)?'Informe o estoque em '+quantitySymbol(value)+', com até três casas decimais.':'Informe um estoque inteiro e não negativo.');
 if(input.imageIllustrative!==undefined&&typeof input.imageIllustrative!=='boolean')throw new ApiError(400,'Confira a indicação da imagem.');
 value.imageIllustrative=input.imageIllustrative;
 value.shipping=validateShipping(input.shipping,{saleUnit:value.saleUnit});
 if(typeof value.active!=='boolean'||!validImageUrl(value.imageUrl))throw new ApiError(400,'Confira a publicação e a imagem do produto.');
 if(updating&&(!Number.isInteger(input.version)||input.version<1))throw new ApiError(400,'Reabra o produto antes de salvar.');
 return {...value,...(updating?{version:input.version}:{})};
}
export function detectImage(bytes){
 if(bytes.length<12)return null;
 if([137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n))return {type:'image/png',extension:'png'};
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return {type:'image/jpeg',extension:'jpg'};
 const tag=(at)=>String.fromCharCode(...bytes.slice(at,at+4));
 if(tag(0)==='RIFF'&&tag(8)==='WEBP')return {type:'image/webp',extension:'webp'};
 return null;
}
