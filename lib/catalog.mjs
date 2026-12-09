import {shippingFromRow} from './product-shipping.mjs';
import {minQuantity} from '../storefront/quantities.mjs';
import {blackFridayCampaign} from '../storefront/black-friday.mjs';
import {categories,categoryUrl} from '../storefront/products.mjs';
import {readCategories} from './categories.mjs';
import {readCatalogSettings,publicProduct} from './catalog-settings.mjs';
import {ApiError} from './admin-security.mjs';
import {readMarketing,applyPromotions,ruleLive} from './marketing.mjs';
import {resolveToolboxKits,kitComponentSkus} from '../storefront/toolbox-kits.mjs';
export function toProduct(row,categoryList=categories,categoryMap=new Map(categoryList.map(c=>[c.id,c.name]))){return {demo:false,shipping:shippingFromRow(row),reviewNotes:row.review_notes??'',id:row.id,sku:row.sku,name:row.name,brand:row.brand??'',category:row.category,categoryLabel:categoryMap.get(row.category)??row.category,categoryUrl:categoryUrl(row.category),unit:row.unit,saleUnit:row.sale_unit??'unit',description:row.description,price:row.price_cents,old:row.compare_price_cents,stock:row.stock,inStock:row.stock!==null&&row.stock>=minQuantity({saleUnit:row.sale_unit})&&row.price_cents!==null,active:!!row.active,removedAt:row.removed_at??null,imageUrl:row.image_url,imageIllustrative:!!row.image_illustrative,version:row.version,updatedAt:row.updated_at,keywords:`${row.name} ${row.brand??''} ${row.sku} ${row.description}`,badge:row.price_cents!==null&&row.compare_price_cents>row.price_cents?`-${Math.round((1-row.price_cents/row.compare_price_cents)*100)}%`:''};}
// D1 work belongs to its Worker request. A shared pending promise can retain a
// cancelled request context and make other visitors fail with the same error.
export function readCatalog(db){
 if(!db)return Promise.reject(new Error("Database unavailable"));
 return loadCatalog(db);
}
export async function readSelectedProducts(db,ids){
 const [categoryList,settings,rules]=await Promise.all([readCategories(db),readCatalogSettings(db),readMarketing(db)]);
 if(!ids.length)return {products:[],settings:{showPrices:settings.showPrices}};
 const placeholders=values=>values.map(()=>'?').join(',');
 const {results:rows}=await db.prepare('SELECT * FROM products WHERE active=1 AND removed_at IS NULL AND id IN ('+placeholders(ids)+')').bind(...ids).all();
 const componentSkus=kitComponentSkus(rows);
 if(componentSkus.length){const {results}=await db.prepare('SELECT * FROM products WHERE active=1 AND removed_at IS NULL AND sku IN ('+placeholders(componentSkus)+')').bind(...componentSkus).all();const present=new Set(rows.map(p=>p.id));for(const row of results)if(!present.has(row.id)){rows.push(row);present.add(row.id);}}
 const categoryMap=new Map(categoryList.map(c=>[c.id,c.name])),now=Date.now();
 const products=resolveToolboxKits(rows.map(row=>toProduct(row,categoryList,categoryMap))).map(p=>publicProduct(applyPromotions(p,rules,now),settings));
 return {products,settings:{showPrices:settings.showPrices}};
}
async function loadCatalog(db){
 const categoryList=await readCategories(db),categoryMap=new Map(categoryList.map(c=>[c.id,c.name]));
 const {results}=await db.prepare('SELECT * FROM products WHERE active = 1 AND removed_at IS NULL ORDER BY updated_at DESC, id').all();
 const settings=await readCatalogSettings(db);
 const rules=await readMarketing(db),now=Date.now();
 const products=resolveToolboxKits(results.map(row=>toProduct(row,categoryList,categoryMap))).map(p=>publicProduct(applyPromotions(p,rules,now),settings));
 const banners=rules.filter(r=>r.kind==='banner'&&ruleLive(r.data,now)).sort((a,b)=>a.data.position-b.data.position||a.id.localeCompare(b.id)).map(r=>({id:r.id,...r.data})).filter(b=>(!b.productId||products.some(p=>p.id===b.productId&&p.stock>0))&&(b.id!==blackFridayCampaign.bannerId||products.some(p=>p.promotion?.id===blackFridayCampaign.id)));
 return {mode:'live',products,categories:categoryList,banners,settings:{showPrices:settings.showPrices}};
}
const insertSql='INSERT INTO products (id,sku,name,category,brand,unit,description,price_cents,compare_price_cents,stock,sale_unit,active,image_url,image_illustrative,review_notes,shipping_json,version,last_change_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?,?)';
function insertStatement(db,id,p,changeId,now){return db.prepare(insertSql).bind(id,p.sku,p.name,p.category,p.brand??'',p.unit,p.description,p.priceCents,p.comparePriceCents,p.stock,p.saleUnit??'unit',p.active?1:0,p.imageUrl,p.imageIllustrative?1:0,p.reviewNotes??'',JSON.stringify(p.shipping??{mode:'consult'}),changeId,now,now);}
function auditStatement(db,id,productId,actor,action,before,after,now){return db.prepare('INSERT INTO product_audit (id,product_id,actor_id,action,before_json,after_json,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM products WHERE id = ? AND last_change_id = ?)').bind(id,productId,actor,action,before?JSON.stringify(before):null,JSON.stringify(after),now,productId,id);}
export async function saveProduct(db,actor,input,id=null){
 const now=Date.now(),changeId=crypto.randomUUID();let before=null;
 if(id){before=await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();if(!before)throw new ApiError(404,'Produto não encontrado.');if(before.removed_at!=null)throw new ApiError(409,'Restaure o produto antes de editá-lo.');if(before.version!==input.version)throw new ApiError(409,'Este produto foi alterado em outra janela. Reabra-o para conferir os valores.');}
 else id=crypto.randomUUID();
 input={...input,shipping:input.shipping??((input.saleUnit??'unit')===(before?.sale_unit??'unit')?shippingFromRow(before||{}):{mode:'consult'}),reviewNotes:input.reviewNotes??before?.review_notes??'',brand:input.brand??before?.brand??'',imageIllustrative:input.imageIllustrative??!!before?.image_illustrative};
 const categoryList=await readCategories(db);
 const after={...input,id,version:before?before.version+1:1};
 const statement=before?db.prepare('UPDATE products SET sku=?,name=?,category=?,brand=?,unit=?,description=?,price_cents=?,compare_price_cents=?,stock=?,sale_unit=?,active=?,image_url=?,image_illustrative=?,review_notes=?,shipping_json=?,version=version+1,last_change_id=?,updated_at=? WHERE id=? AND version=?').bind(input.sku,input.name,input.category,input.brand,input.unit,input.description,input.priceCents,input.comparePriceCents,input.stock,input.saleUnit??'unit',input.active?1:0,input.imageUrl,input.imageIllustrative?1:0,input.reviewNotes,JSON.stringify(input.shipping),changeId,now,id,input.version):insertStatement(db,id,input,changeId,now);
 try{const result=await db.batch([statement,auditStatement(db,changeId,id,actor,before?'updated':'created',before?toProduct(before,categoryList):null,after,now)]);if(result[0].meta.changes!==1)throw new ApiError(409,'O produto mudou enquanto você editava. Reabra e tente novamente.');}
 catch(error){if(error instanceof ApiError)throw error;if(String(error).includes('UNIQUE constraint failed'))throw new ApiError(409,'Já existe um produto com esse código.');throw error;}
 return toProduct(await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first(),await readCategories(db));
}
export async function changeProductRemoval(db,actor,id,version,remove){
 const before=await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();
 if(!before)throw new ApiError(404,'Produto não encontrado.');
 if(before.version!==version)throw new ApiError(409,'Este produto mudou em outra janela. Atualize a lista e tente novamente.');
 if((before.removed_at!=null)===remove)throw new ApiError(409,remove?'Este produto já foi removido.':'Este produto já foi restaurado.');
 const now=Date.now(),changeId=crypto.randomUUID(),removedAt=remove?now:null;
 const after={...toProduct(before),active:false,removedAt,version:version+1,updatedAt:now};
 const statement=db.prepare('UPDATE products SET active=0,removed_at=?,version=version+1,last_change_id=?,updated_at=? WHERE id=? AND version=?').bind(removedAt,changeId,now,id,version);
 const result=await db.batch([statement,auditStatement(db,changeId,id,actor,remove?'removed':'restored',toProduct(before),after,now)]);
 if(result[0].meta.changes!==1)throw new ApiError(409,'O produto mudou enquanto você confirmava. Atualize a lista e tente novamente.');
 return toProduct(await db.prepare('SELECT * FROM products WHERE id = ?').bind(id).first());
}
