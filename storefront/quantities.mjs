export const isWeight=p=>p.saleUnit==='kg';
export const isLength=p=>p.saleUnit==='m';
export const isFractional=p=>isWeight(p)||isLength(p);
export const quantityScale=p=>isFractional(p)?1000:1;
export const minQuantity=p=>isWeight(p)?0.1:isLength(p)?0.001:1;
export const quantitySymbol=p=>isWeight(p)?'kg':isLength(p)?'m':'un.';
export const quantityLabel=p=>isWeight(p)?'Peso em kg':isLength(p)?'Comprimento em metros':'Quantidade';
export const saleUnitLabel=p=>isWeight(p)?'por kg':isLength(p)?'por metro':'por unidade';
export const defaultQuantity=p=>isLength(p)?Math.min(1,p.stock??1):minQuantity(p);
export function validQuantity(n,p,{zero=false}={}){const scale=quantityScale(p);return typeof n==='number'&&Number.isFinite(n)&&n>=(zero?0:minQuantity(p))&&n<=1000000&&Math.abs(n*scale-Math.round(n*scale))<0.0000001;}
export const roundedQuantity=n=>Math.round(n*1000)/1000;
export const quantityText=(n,p)=>n.toLocaleString('pt-BR',{maximumFractionDigits:isFractional(p)?3:0})+' '+quantitySymbol(p);
export const lineTotal=(p,n)=>Math.round(p.price*n);
export const maxQuantity=p=>Math.min(99,p.stock??0);
