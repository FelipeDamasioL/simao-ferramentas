export function splitClamps(plan,existing){
 const skus=new Set(existing.map(p=>p.sku));
 return {pending:plan.products.filter(r=>!skus.has(r.product.sku)),existing:plan.products.filter(r=>skus.has(r.product.sku))};
}
export async function publishClamps(plan,{request,upload,onProgress=()=>{}}){
 const current=await request('/api/admin/products');
 const {pending,existing}=splitClamps(plan,current.products);
 const result={created:[],skipped:existing.map(r=>r.product.sku)};
 if(!pending.length)return result;
 let category=current.categories.find(c=>c.id==='abracadeiras');
 if(!category)category=(await request('/api/admin/categories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(plan.category)})).category;
 const images=new Map();
 for(const [index,row] of pending.entries()){
  onProgress({index:index+1,total:pending.length,sku:row.product.sku,created:result.created.length});
  if(!images.has(row.imageAsset))images.set(row.imageAsset,await upload(row.imageAsset));
  const product={...row.product,category:category.id,imageUrl:images.get(row.imageAsset)};
  const saved=await request('/api/admin/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(product)});
  result.created.push({id:saved.product.id,sku:saved.product.sku});
 }
 return result;
}
