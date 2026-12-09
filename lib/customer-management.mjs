import {api,json,masterIdentity,requireSameOrigin,readJson,ApiError} from './admin-security.mjs';
import {strictObject,newPassword} from './customer-validation.mjs';
import {hashPassword,digest,token} from './account-crypto.mjs';
import {rateLimit} from './account-rate-limit.mjs';
import {uuid} from './marketing.mjs';
export function customerPasswordApi(request,env){return api(async()=>{
 const actor=await masterIdentity(request,env);requireSameOrigin(request);
 const body=await readJson(request);strictObject(body,['customerId','password','version']);
 if(!uuid(body.customerId)||!Number.isSafeInteger(body.version)||body.version<1)throw new ApiError(400,'Reabra o cadastro do cliente.');
 const password=newPassword(body.password);await rateLimit(env,'master-password-reset',actor,20,3600);
 const hash=await hashPassword(password),now=Date.now(),auditId=crypto.randomUUID();
 const result=await env.DB.batch([
  env.DB.prepare('UPDATE customer_accounts SET password_hash=?,recovery_hash=?,reset_hash=NULL,reset_expires=NULL,verify_hash=NULL,verify_expires=NULL,must_change_password=1,auth_version=auth_version+1,updated_at=? WHERE id=? AND auth_version=?').bind(hash,digest(token()),now,body.customerId,body.version),
  env.DB.prepare("DELETE FROM account_sessions WHERE principal_id=? AND kind='customer' AND auth_version<>CAST((SELECT auth_version FROM customer_accounts WHERE id=?) AS TEXT)").bind(body.customerId,body.customerId),
  env.DB.prepare('INSERT INTO management_audit(id,actor_id,subject_id,action,detail_json,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM customer_accounts WHERE id=? AND password_hash=?)').bind(auditId,actor,body.customerId,'customer-password-reset','{"temporary":true}',now,body.customerId,hash)
 ]);
 if(result[0].meta.changes!==1)throw new ApiError(409,'O cliente foi atualizado. Reabra o cadastro antes de redefinir.');
 return json({ok:true,version:body.version+1,message:'Senha temporária definida. Os acessos anteriores foram encerrados; o cliente deverá criar uma nova senha ao entrar.'});
});}
