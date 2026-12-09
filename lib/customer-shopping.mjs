import {parseProductIds,selectWithComponents,browserProduct} from './public-catalog.mjs';
import {validQuantity} from '../storefront/quantities.mjs';
import {api,json,ApiError,readJson,requireSameOrigin,masterIdentity} from './admin-security.mjs';
import {strictObject} from './customer-validation.mjs';
import {readSession} from './account-session.mjs';
import {rateLimit} from './account-rate-limit.mjs';
import {readCatalog} from './catalog.mjs';
import {recommend,discover} from '../storefront/recommendations.mjs';
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
export async function customerSession(request,env){const s=await readSession(request,env);if(!s)throw new ApiError(401,'Entre na sua conta.');if(s.kind!=='customer')throw new ApiError(403,'Use uma conta de cliente.');if(s.mustChangePassword)throw new ApiError(403,'Crie sua nova senha em Minha conta antes de continuar.');return s;}
export async function purchaseHistory(db,id){const {results}=await db.prepare('SELECT p.id,p.purchased_at,p.reference,p.voided_at,i.product_id,i.name,i.quantity,i.sale_unit FROM (SELECT * FROM customer_purchases WHERE customer_id=? ORDER BY purchased_at DESC,id LIMIT 30) p JOIN customer_purchase_items i ON i.purchase_id=p.id ORDER BY p.purchased_at DESC,p.id,i.product_id').bind(id).all();const rows=new Map();for(const r of results){if(!rows.has(r.id))rows.set(r.id,{id:r.id,purchasedAt:r.purchased_at,reference:r.reference,voidedAt:r.voided_at,items:[]});rows.get(r.id).items.push({productId:r.product_id,name:r.name,quantity:r.quantity,saleUnit:r.sale_unit});}return [...rows.values()];}
export function shoppingApi(request,env,action){return api(async()=>{
 if(request.method!=='GET')requireSameOrigin(request);
 const s=await customerSession(request,env),db=env.DB;
 if(action==='shopping'&&request.method==='GET'){
  const pref=await db.prepare('SELECT recommendations_enabled FROM customer_accounts WHERE id=?').bind(s.id).first();
  const {results}=await db.prepare('SELECT product_id,favorite FROM customer_signals WHERE customer_id=? AND favorite=1').bind(s.id).all();
  return json({enabled:!!pref.recommendations_enabled,favorites:results.map(x=>x.product_id),purchases:await purchaseHistory(db,s.id)});
 }
 if(action==='shopping-preferences'){
  const body=await readJson(request);strictObject(body,['enabled','clear']);if(typeof body.enabled!=='boolean'||(body.clear!==undefined&&typeof body.clear!=='boolean'))throw new ApiError(400,'Preferência inválida.');
  const statements=[db.prepare('UPDATE customer_accounts SET recommendations_enabled=? WHERE id=?').bind(body.enabled?1:0,s.id)];
  if(body.clear)statements.push(db.prepare('UPDATE customer_signals SET views=0,viewed_at=0 WHERE customer_id=?').bind(s.id));
  await db.batch(statements);return json({enabled:body.enabled});
 }
 if(action==='shopping-event'){
  const body=await readJson(request);strictObject(body,['productId','type','selected']);if(!uuid(body.productId)||!['view','favorite'].includes(body.type)||body.type==='favorite'&&typeof body.selected!=='boolean')throw new ApiError(400,'Preferência inválida.');
  await rateLimit(env,'shopping-event:customer',s.id,180,900);await rateLimit(env,'shopping-event:ip',request.headers.get('cf-connecting-ip')||'unknown',600,900);
  const p=await db.prepare('SELECT id FROM products WHERE id=? AND active=1 AND removed_at IS NULL').bind(body.productId).first();if(!p)throw new ApiError(404,'Produto indisponível.');
  const pref=await db.prepare('SELECT recommendations_enabled FROM customer_accounts WHERE id=?').bind(s.id).first();if(body.type==='view'&&!pref.recommendations_enabled)return json({ok:true});
  const now=Date.now();
  if(body.type==='favorite')await db.prepare('INSERT INTO customer_signals (customer_id,product_id,favorite,views,viewed_at) VALUES (?,?,?,0,0) ON CONFLICT(customer_id,product_id) DO UPDATE SET favorite=excluded.favorite').bind(s.id,p.id,body.selected?1:0).run();
  else await db.prepare('INSERT INTO customer_signals (customer_id,product_id,favorite,views,viewed_at) VALUES (?,?,0,1,?) ON CONFLICT(customer_id,product_id) DO UPDATE SET views=MIN(3,views+1),viewed_at=excluded.viewed_at WHERE customer_signals.viewed_at<?').bind(s.id,p.id,now,now-3600000).run();
  await db.prepare('DELETE FROM customer_signals WHERE customer_id=? AND favorite=0 AND viewed_at<?').bind(s.id,now-90*86400000).run();return json({ok:true});
 }
 throw new ApiError(404,'Operação não encontrada.');
});}
export function recommendationsApi(request,env){return api(async()=>{
 const params=new URL(request.url).searchParams,seen=parseProductIds(params.get('seen'),50),favorites=parseProductIds(params.get('favorites'),50);
 const catalog=await readCatalog(env.DB),s=await readSession(request,env);let result={items:discover(catalog.products,8),mode:'discovery'};
 if(s?.kind==='customer'&&!s.mustChangePassword){
  const pref=await env.DB.prepare('SELECT recommendations_enabled FROM customer_accounts WHERE id=?').bind(s.id).first();
  if(pref.recommendations_enabled){
   const {results:purchases}=await env.DB.prepare('SELECT i.product_id AS productId,p.purchased_at AS purchasedAt FROM customer_purchase_items i JOIN customer_purchases p ON p.id=i.purchase_id WHERE p.customer_id=? AND p.voided_at IS NULL AND p.purchased_at>=?').bind(s.id,Date.now()-365*86400000).all();
   const {results:signals}=await env.DB.prepare('SELECT product_id AS productId,favorite,views,viewed_at AS viewedAt FROM customer_signals WHERE customer_id=?').bind(s.id).all();
   result=recommend({products:catalog.products,purchases,signals});
  }
 }
 if(!s){result=recommend({products:catalog.products,signals:[...seen.map((productId,i)=>({productId,views:1,viewedAt:Date.now()-i*60000})),...favorites.map(productId=>({productId,favorite:true}))]});}
 const best={};for(const days of [7,30]){const {results}=await env.DB.prepare('SELECT i.product_id AS id,COUNT(*) AS frequency,MAX(p.purchased_at) AS latest FROM customer_purchase_items i JOIN customer_purchases p ON p.id=i.purchase_id JOIN products x ON x.id=i.product_id WHERE p.voided_at IS NULL AND p.purchased_at>=? AND p.purchased_at<=? AND x.active=1 AND x.removed_at IS NULL AND (x.stock IS NULL OR x.stock>=CASE WHEN x.sale_unit=\'kg\' THEN 0.1 WHEN x.sale_unit=\'m\' THEN 0.001 ELSE 1 END) GROUP BY i.product_id ORDER BY frequency DESC,latest DESC,i.product_id LIMIT 4').bind(Date.now()-days*86400000,Date.now()).all();best[days]=results.map(x=>x.id);}
 return json({ids:result.items.map(p=>p.id),mode:result.mode,best,products:selectWithComponents(catalog.products,[...result.items.map(p=>p.id),...Object.values(best).flat(),...seen.slice(0,4)]).map(browserProduct)});
});}
export function purchasesApi(request,env){return api(async()=>{
 if(request.method!=='GET')requireSameOrigin(request);const actor=await masterIdentity(request,env),db=env.DB,url=new URL(request.url);
 if(request.method==='GET'){
  if(url.searchParams.has('q')){const q=(url.searchParams.get('q')||'').trim().slice(0,100);if(q.length<2)return json({products:[]});const needle='%'+q.replace(/[\\%_]/g,'\\$&')+'%';const {results}=await db.prepare("SELECT id,sku,name,sale_unit FROM products WHERE removed_at IS NULL AND (name LIKE ? ESCAPE '\\' OR sku LIKE ? ESCAPE '\\' OR brand LIKE ? ESCAPE '\\') ORDER BY name LIMIT 15").bind(needle,needle,needle).all();return json({products:results.map(p=>({id:p.id,sku:p.sku,name:p.name,saleUnit:p.sale_unit}))});}
  const id=url.searchParams.get('customer');if(!uuid(id))throw new ApiError(400,'Cliente inválido.');return json({purchases:await purchaseHistory(db,id)});
 }
 const body=await readJson(request);
 if(request.method==='PATCH'){
  strictObject(body,['id','customerId','voided']);if(!uuid(body.id)||!uuid(body.customerId)||typeof body.voided!=='boolean')throw new ApiError(400,'Registro inválido.');
  const result=await db.prepare('UPDATE customer_purchases SET voided_at=?,updated_by=?,updated_at=? WHERE id=? AND customer_id=?').bind(body.voided?Date.now():null,actor,Date.now(),body.id,body.customerId).run();if(result.meta.changes!==1)throw new ApiError(404,'Compra não encontrada.');return json({ok:true});
 }
 strictObject(body,['id','customerId','date','reference','items']);if(!uuid(body.id)||!uuid(body.customerId)||!Array.isArray(body.items)||!body.items.length||body.items.length>30||!/^\d{4}-\d{2}-\d{2}$/.test(body.date||''))throw new ApiError(400,'Confira cliente, data e itens.');
 const when=Date.parse(body.date+'T00:00:00-03:00');if(!Number.isFinite(when)||new Date(when).toISOString().slice(0,10)!==body.date||when>Date.now()||when<Date.UTC(2000,0,1))throw new ApiError(400,'Informe a data real da compra, sem datas futuras.');
 if(body.reference!==undefined&&typeof body.reference!=='string')throw new ApiError(400,'Referência inválida.');const reference=(body.reference||'').trim();if(reference.length>80||/[<>\x00-\x1f]/.test(reference))throw new ApiError(400,'Referência inválida.');
 if(!await db.prepare('SELECT id FROM customer_accounts WHERE id=?').bind(body.customerId).first())throw new ApiError(404,'Cliente não encontrado.');
 const prior=await db.prepare('SELECT customer_id,purchased_at,reference FROM customer_purchases WHERE id=?').bind(body.id).first();if(prior){const {results}=await db.prepare('SELECT product_id,quantity FROM customer_purchase_items WHERE purchase_id=?').bind(body.id).all();if(prior.customer_id!==body.customerId||prior.purchased_at!==when||prior.reference!==reference||results.length!==body.items.length||!results.every(r=>body.items.some(i=>i.productId===r.product_id&&i.quantity===r.quantity)))throw new ApiError(409,'Este envio já foi salvo com outros dados. Reabra o cadastro antes de registrar outra compra.');return json({ok:true,duplicate:true});}
 if(reference&&await db.prepare('SELECT id FROM customer_purchases WHERE customer_id=? AND reference=? AND voided_at IS NULL').bind(body.customerId,reference).first())throw new ApiError(409,'Esta referência de venda já está registrada para o cliente.');
 const items=[],seen=new Set();for(const item of body.items){strictObject(item,['productId','quantity']);if(!uuid(item.productId)||seen.has(item.productId)||typeof item.quantity!=='number'||!Number.isFinite(item.quantity)||item.quantity<=0||item.quantity>1000000)throw new ApiError(400,'Confira os itens e as quantidades.');seen.add(item.productId);const p=await db.prepare('SELECT id,name,sale_unit FROM products WHERE id=? AND removed_at IS NULL').bind(item.productId).first();if(!p)throw new ApiError(400,'Um produto não está mais disponível no cadastro.');if(!validQuantity(item.quantity,{saleUnit:p.sale_unit}))throw new ApiError(400,'Informe unidades inteiras, peso a partir de 0,1 kg ou comprimento em metros com até três casas decimais.');items.push({...p,quantity:item.quantity});}
 const now=Date.now();await db.batch([db.prepare('INSERT INTO customer_purchases (id,customer_id,purchased_at,reference,created_by,created_at,updated_by,updated_at) VALUES (?,?,?,?,?,?,?,?)').bind(body.id,body.customerId,when,reference,actor,now,actor,now),...items.map(p=>db.prepare('INSERT INTO customer_purchase_items (purchase_id,product_id,name,quantity,sale_unit) VALUES (?,?,?,?,?)').bind(body.id,p.id,p.name,p.quantity,p.sale_unit))]);return json({ok:true},201);
});}
