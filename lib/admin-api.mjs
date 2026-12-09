import {api,json,masterIdentity,requireSameOrigin,readJson,readLimited,ApiError} from './admin-security.mjs';
import {readCategories,createCategory} from './categories.mjs';
import {validateProduct,detectImage} from './product-validation.mjs';
import {toProduct,saveProduct,changeProductRemoval} from './catalog.mjs';
import {readCatalogSettings,updateCatalogSettings} from './catalog-settings.mjs';
export function adminApi(request,env,action,id){return api(async()=>{
 const actor=await masterIdentity(request,env);
 if(request.method!=='GET')requireSameOrigin(request);
 if(action==='settings')return json({settings:await readCatalogSettings(env.DB)});
 if(action==='update-settings')return json({settings:await updateCatalogSettings(env.DB,actor,await readJson(request))});
 if(action==='list'){
  const {results}=await env.DB.prepare('SELECT * FROM products ORDER BY updated_at DESC,id').all();
  const categories=await readCategories(env.DB);
  return json({products:results.map(row=>toProduct(row,categories)),categories});
 }
 if(action==='categories')return json({categories:await readCategories(env.DB)});
 if(action==='create-category')return json({category:await createCategory(env.DB,actor,await readJson(request))},201);
 if(action==='create'||action==='update'){
  const categories=await readCategories(env.DB);
  const input=validateProduct(await readJson(request),{updating:action==='update',categoryIds:new Set(categories.map(c=>c.id))});
  if(input.imageUrl.startsWith('/media/')){const object=await env.BUCKET.head(input.imageUrl.slice('/media/'.length));if(!object)throw new ApiError(400,'A imagem não está disponível. Envie-a novamente.');}
  return json({product:await saveProduct(env.DB,actor,input,action==='update'?id:null)},action==='create'?201:200);
 }
 if(action==='remove'||action==='restore'){
  const body=await readJson(request);
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>key!=='version')||!Number.isSafeInteger(body.version)||body.version<1)throw new ApiError(400,'Atualize a lista e tente novamente.');
  return json({product:await changeProductRemoval(env.DB,actor,id,body.version,action==='remove')});
 }
 if(action==='history'){
  const {results}=await env.DB.prepare('SELECT id,product_id,action,before_json,after_json,created_at FROM product_audit ORDER BY created_at DESC,id DESC LIMIT 50').all();
  return json({history:results.map(r=>({...r,before:r.before_json?JSON.parse(r.before_json):null,after:JSON.parse(r.after_json),before_json:undefined,after_json:undefined}))});
 }
 if(action==='image'){
  const bytes=await readLimited(request,5*1024*1024),image=detectImage(bytes);
  if(!image)throw new ApiError(415,'Envie uma imagem PNG, JPEG ou WebP de até 5 MB.');
  const key=`products/${crypto.randomUUID()}.${image.extension}`;
  await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:image.type,cacheControl:'public, max-age=31536000, immutable'}});
  return json({imageUrl:`/media/${key}`},201);
 }
 throw new ApiError(404,'Operação não encontrada.');
});}
