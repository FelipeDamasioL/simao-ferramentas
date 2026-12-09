import profiles from './shipping-profiles.mjs';
import {api,json,masterIdentity,readJson,requireSameOrigin,ApiError} from './admin-security.mjs';
import {strictObject} from './customer-validation.mjs';
import {validateShipping} from './product-shipping.mjs';
import {rateLimit} from './account-rate-limit.mjs';
const batchSize=25,blank=new Set(['{"mode":"consult"}','{"mode":"consult","notes":""}']);
export function matchesProfile(row,p){return row&&row.id===p.id&&row.sku===p.sku&&row.name===p.name&&row.unit===p.unit&&row.sale_unit===p.saleUnit&&row.active===1&&row.removed_at===null&&row.stock>0;}
export function shippingImportApi(request,env){return api(async()=>{
 const actor=await masterIdentity(request,env);
 if(request.method==='GET'){
  const {results}=await env.DB.prepare('SELECT id,sku,name,unit,sale_unit,active,removed_at,stock,shipping_json FROM products WHERE active=1 AND removed_at IS NULL AND stock>0').all(),byId=new Map(results.map(p=>[p.id,p]));
  let available=0,applied=0,changed=0;for(const p of profiles){const row=byId.get(p.id);if(!matchesProfile(row,p)){changed++;continue;}if(blank.has(row.shipping_json))available++;else applied++;}
  return json({total:profiles.length,available,applied,changed,estimated:profiles.filter(p=>p.shipping.basis==='estimated').length,originalBoxes:profiles.filter(p=>p.shipping.packaging==='original').length});
 }
 requireSameOrigin(request);await rateLimit(env,'shipping-import',actor,120,900);
 const body=await readJson(request);strictObject(body,['cursor']);
 if(!Number.isInteger(body.cursor)||body.cursor<0||body.cursor>=profiles.length)throw new ApiError(400,'Atualize a preparação das embalagens.');
 const batch=profiles.slice(body.cursor,body.cursor+batchSize),now=Date.now(),change='shipping-research:'+crypto.randomUUID();
 const statements=batch.map(p=>env.DB.prepare(`UPDATE products SET shipping_json=?,version=version+1,last_change_id=? WHERE id=? AND sku=? AND name=? AND unit=? AND sale_unit=? AND active=1 AND removed_at IS NULL AND stock>0 AND shipping_json IN ('{"mode":"consult"}','{"mode":"consult","notes":""}')`).bind(JSON.stringify(validateShipping(p.shipping,{saleUnit:p.saleUnit})),change,p.id,p.sku,p.name,p.unit,p.saleUnit));
 // Atomic bounded batch. Retries and concurrent edits never overwrite an existing profile.
 statements.push(env.DB.prepare('INSERT INTO management_audit(id,actor_id,subject_id,action,detail_json,created_at) SELECT ?,?,?,?,json_object(\'applied\',(SELECT count(*) FROM products WHERE last_change_id=?),\'products\',json(?),\'basis\',\'Researched estimates; verify before buying labels\'),?').bind(crypto.randomUUID(),actor,'shipping-catalog','shipping-profiles',change,JSON.stringify(batch.map(p=>p.id)),now));
 const results=await env.DB.batch(statements),applied=results.slice(0,-1).reduce((n,r)=>n+(r.meta?.changes||0),0),cursor=Math.min(profiles.length,body.cursor+batchSize);
 return json({applied,processed:batch.length,cursor,total:profiles.length,done:cursor===profiles.length});
});}
