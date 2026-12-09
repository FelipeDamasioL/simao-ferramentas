const validId=id=>typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id);
export function savedCart(value){
 const cart={};for(const [id,n] of Object.entries(value&&typeof value==='object'?value:{}).slice(0,100))if(validId(id)&&typeof n==='number'&&Number.isFinite(n)&&n>0)cart[id]=n;return cart;
}
export function createCatalogClient(catalog,{fetcher=globalThis.fetch}={}){
 const products=catalog.products??(catalog.products=[]),map=new Map(products.map(p=>[p.id,p]));
 function merge(data){
  if(!Array.isArray(data.products))throw Error('Não foi possível conferir os produtos.');
  const received=new Set(data.products.map(p=>p.id));
  for(const id of data.requestedIds||[])if(!received.has(id))map.delete(id);
  for(const p of data.products)map.set(p.id,p);
  products.splice(0,products.length,...map.values());if(data.settings)catalog.settings=data.settings;return data;
 }
 async function query(params,{signal}={}){
  const response=await fetcher('/api/catalog?'+new URLSearchParams(params),{cache:'no-store',signal:signal||AbortSignal.timeout(20000)});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Não consegui conferir o estoque agora. Tente novamente em instantes.');return merge(data);
 }
 async function ensure(ids,{force=false}={}){
  const needed=[...new Set(ids)].filter(validId).filter(id=>force||!map.has(id));
  for(let i=0;i<needed.length;i+=64)await query({ids:needed.slice(i,i+64).join(',')});
  return catalog;
 }
 return {products,map,merge,query,ensure};
}
