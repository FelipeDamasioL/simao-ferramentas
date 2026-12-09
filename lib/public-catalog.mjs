import {listing} from '../storefront/catalog-listing.mjs';
import {kitComponentSkus,toolboxKits} from '../storefront/toolbox-kits.mjs';
import {ApiError,api,json} from './admin-security.mjs';
import {readCatalog,readSelectedProducts} from './catalog.mjs';
export const productIdPattern=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export function parseProductIds(value,max=64){
 const ids=[...new Set(String(value||'').split(',').filter(Boolean))];
 if(ids.length>max||ids.some(id=>!productIdPattern.test(id)))throw new ApiError(400,'Confira os produtos solicitados.');
 return ids;
}
export function browserProduct({keywords,reviewNotes,version,updatedAt,...product}){return product;}
export function selectWithComponents(products,ids,{variants=false}={}){
 const wanted=new Set(ids);
 if(variants&&products.some(p=>wanted.has(p.id)&&toolboxKits[p.sku]))for(const p of products)if(toolboxKits[p.sku])wanted.add(p.id);
 const componentSkus=new Set(kitComponentSkus(products.filter(p=>wanted.has(p.id))));
 return products.filter(p=>wanted.has(p.id)||componentSkus.has(p.sku));
}
// Hydrate only products shown on this page and the stock dependencies of kits.
export function pageCatalog(catalog,page){
 const ids=[...page.content.matchAll(/data-(?:add|favorite|toolbox-variant)="([a-f0-9-]+)"/g)].map(m=>m[1]);
 if(page.product)ids.push(page.product);
 return {mode:'partial',products:selectWithComponents(catalog.products,ids,{variants:true}).map(browserProduct),categories:catalog.categories,settings:catalog.settings};
}
export function catalogSelection(catalog,params){
 const category=params.get('category')||'todos',query=params.has('q')?params.get('q'):null;
 if(category.length>100||(query?.length||0)>200)throw new ApiError(400,'A busca é muito longa.');
 const result=listing(catalog.products,{category,categories:catalog.categories,query,sort:params.get('ordem')||'featured',page:params.get('pagina')||1,size:params.get('suggest')==='1'?5:24});
 return {mode:'partial',products:result.items.map(browserProduct),settings:catalog.settings,pagination:{total:result.total,page:result.page,pages:result.pages,start:result.start}};
}
export function publicCatalogApi(request,env){return api(async()=>{
 const params=new URL(request.url).searchParams;
 // Old open tabs expect a complete catalog; never let them reconcile a partial page as a deletion.
 if(!params.size)return json({error:'Atualize a página para carregar a nova versão da loja. Seu carrinho continua salvo.'},409);
 if(params.has('ids')){
  const ids=parseProductIds(params.get('ids')),catalog=await readSelectedProducts(env.DB,ids);
  return json({mode:'partial',products:catalog.products.map(browserProduct),settings:catalog.settings,requestedIds:ids});
 }
 return json(catalogSelection(await readCatalog(env.DB),params));
});}
