import {ApiError} from './admin-security.mjs';
import {privateDigest} from './account-crypto.mjs';
export const LOGIN_MAX_ATTEMPTS=5;
export const LOGIN_LOCK_SECONDS=15*60;
function loginBlocked(){
 const error=new ApiError(429,'Limite de 5 tentativas atingido. Solicite e confirme um código por e-mail para desbloquear o acesso.');
 error.code='LOGIN_LOCKED';return error;
}
export const loginKey=(env,scope,identifier)=>privateDigest(env.AUTH_RATE_SECRET,scope+':account:'+identifier);
export async function beginLoginAttempt(request,env,scope,identifier,{trackAccount=true}={}){
 // Both login forms share the IP budget; account limits also survive IP/browser changes.
 await rateLimit(env,'login:ip',request.headers.get('cf-connecting-ip')||'unknown',40,LOGIN_LOCK_SECONDS);
 // Unknown usernames must not create permanent lockout rows in the database.
 if(!trackAccount){
  // Preserve the same five-guess response for absent accounts, but use only
  // 2,048 expiring buckets instead of permanent rows for attacker-chosen names.
  const slot=String(parseInt(privateDigest(env.AUTH_RATE_SECRET,scope+':'+identifier).slice(0,8),16)%2048);
  try{await rateLimit(env,'login:unknown-bucket',slot,4,86400);}catch(error){if(error instanceof ApiError&&error.status===429)throw loginBlocked();throw error;}
  return {unknown:true};
 }
 const key=loginKey(env,scope,identifier),generation=crypto.randomUUID();
 // Reserve a slot atomically BEFORE checking a password, including concurrent requests.
 // There is no timed unlock. Only a successful login before lockout or the email code clears this row.
 const row=await env.DB.prepare(`INSERT INTO account_login_security (key,hits,generation) VALUES (?,1,?)
 ON CONFLICT(key) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits,generation`).bind(key,generation,LOGIN_MAX_ATTEMPTS).first();
 if(!row)throw loginBlocked();
 return {key,hits:row.hits,generation:row.generation};
}
export async function finishLoginAttempt(env,attempt,valid){
 if(attempt.unknown)return;
 if(valid){
  // Never erase attempts that arrived while this password was being verified.
  const result=await env.DB.prepare('DELETE FROM account_login_security WHERE key=? AND hits=? AND generation=?').bind(attempt.key,attempt.hits,attempt.generation).run();
  if(result.meta.changes===1)return;
  const current=await env.DB.prepare('SELECT hits,generation FROM account_login_security WHERE key=?').bind(attempt.key).first();
  if(!current||current.generation!==attempt.generation)throw new ApiError(409,'O acesso foi atualizado. Entre novamente.');
  if(current.hits>=LOGIN_MAX_ATTEMPTS)throw loginBlocked();
 }else if(attempt.hits>=LOGIN_MAX_ATTEMPTS)throw loginBlocked();
}
export async function rateLimit(env,scope,value,max,seconds){
 if(!env.DB||!env.AUTH_RATE_SECRET)throw new ApiError(503,'O acesso está sendo configurado. Tente novamente em breve.');
 const now=Date.now(),key=privateDigest(env.AUTH_RATE_SECRET,scope+':'+value);
 const row=await env.DB.prepare(`INSERT INTO account_rate_limits (key,hits,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN expires_at<=? THEN 1 ELSE hits+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING hits`).bind(key,now+seconds*1000,now,now).first();
 if(row.hits>max){const error=new ApiError(429,'Muitas tentativas. Aguarde alguns minutos e tente novamente.');error.retryAfter=seconds;throw error;}
}
export async function limitRequest(request,env,scope,identifier,max=8,seconds=900){
 const ip=request.headers.get('cf-connecting-ip')||'unknown';
 await rateLimit(env,scope+':ip',ip,40,900);
 if(identifier)await rateLimit(env,scope+':account',identifier,max,seconds);
 await env.DB.prepare('DELETE FROM account_rate_limits WHERE expires_at<=?').bind(Date.now()).run();
}
