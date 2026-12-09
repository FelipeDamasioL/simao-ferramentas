import {api,json,ApiError,masterIdentity,requireSameOrigin} from './admin-security.mjs';
import {readSession} from './account-session.mjs';
import {limitRequest} from './account-rate-limit.mjs';
import {digest} from './account-crypto.mjs';

// Bounded, known tables only. Runtime sessions and one-time codes are never exported.
export const BACKUP_TABLES=['catalog_settings','shipping_settings','categories','products','product_audit','customer_accounts','customer_signals','customer_purchases','customer_purchase_items','marketing_rules','management_audit','quote_requests','master_credentials','account_login_security'];
function safeRows(table,rows){return rows.map(row=>{
 if(table==='shipping_settings')return {...row,token_encrypted:'',tested_at:0,data_json:JSON.stringify({...JSON.parse(row.data_json),enabled:false})};
 if(table==='customer_accounts')return {...row,reset_hash:null,reset_expires:null,verify_hash:null,verify_expires:null};
 if(table==='account_login_security')return {...row,code_hash:null,code_expires:null,code_tries:0,last_sent_at:0};
 return row;
});}
export async function captureDatabase(db){
 // D1 batch executes atomically, so related tables come from one consistent snapshot.
 const results=await db.batch(BACKUP_TABLES.map(table=>db.prepare(`SELECT * FROM ${table}`)));
 const tables={};for(let i=0;i<BACKUP_TABLES.length;i++){
  const table=BACKUP_TABLES[i],rows=results[i]?.results;
  if(!Array.isArray(rows))throw new Error('Incomplete database snapshot');
  const records=safeRows(table,rows);tables[table]={count:records.length,sha256:digest(JSON.stringify(records)),rows:records};
 }
 return {format:'simao-database-backup',version:1,schemaMigration:12,createdAt:new Date().toISOString(),scope:'Database only; product images in R2 and runtime secrets are separate.',tables};
}
export function databaseBackupApi(request,env){return api(async()=>{
 requireSameOrigin(request);await masterIdentity(request,env);
 const session=await readSession(request,env);
 if(Date.now()-session.authenticatedAt>600000)throw new ApiError(401,'Para baixar o backup, entre novamente e confirme um código por e-mail.');
 await limitRequest(request,env,'database-backup',session.id,2,3600);
 const snapshot=await captureDatabase(env.DB),response=json(snapshot);
 response.headers.set('Content-Disposition',`attachment; filename="simao-banco-${snapshot.createdAt.slice(0,10)}.json"`);
 return response;
});}
