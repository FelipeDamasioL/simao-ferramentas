import {searchProducts} from './search.mjs';
import {escapeHtml as esc} from './ui.mjs';
import {matchesNavigationCategory} from './category-tree.mjs';
export const pageSize=24;
export function matchesCategory(product,category,categories=[]){return category==='todos'||(category==='ofertas'?product.price!==null&&(product.old>product.price||!!product.promotion):matchesNavigationCategory(product,category,categories));}
export function listing(products,{category='todos',categories=[],query=null,sort='featured',page=1,size=pageSize}={}){
 let rows=query===null?products.filter(p=>matchesCategory(p,category,categories)):searchProducts(products,query);
 if(sort==='low'||sort==='high')rows.sort((a,b)=>a.price===null?b.price===null?0:1:b.price===null?-1:sort==='low'?a.price-b.price:b.price-a.price);
 if(sort==='name')rows.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 const pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(pages,Math.max(1,Number.isSafeInteger(Number(page))?Number(page):1)),start=(current-1)*size;
 return {items:rows.slice(start,start+size),total:rows.length,page:current,pages,start};
}
export function pagination(result,search=''){
 if(result.pages<=1)return '';
 const href=page=>{const params=new URLSearchParams(search);params.set('pagina',String(page));return '?'+esc(params.toString());};
 const numbers=[...new Set([1,result.page-1,result.page,result.page+1,result.pages])].filter(p=>p>=1&&p<=result.pages).sort((a,b)=>a-b);
 let last=0;
 return (result.page>1?`<a href="${href(result.page-1)}" rel="prev">Anterior</a>`:'')+numbers.map(p=>{const gap=last&&p-last>1?'<span aria-hidden="true">…</span>':'';last=p;return gap+`<a href="${href(p)}" ${p===result.page?'aria-current="page"':''} aria-label="Página ${p}">${p}</a>`;}).join('')+(result.page<result.pages?`<a href="${href(result.page+1)}" rel="next">Próxima</a>`:'');
}
