import {randomInt,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {ApiError} from './admin-security.mjs';
import {privateDigest} from './account-crypto.mjs';
import {loginKey,limitRequest,rateLimit,LOGIN_MAX_ATTEMPTS} from './account-rate-limit.mjs';
import {mailEnabled} from './account-mail.mjs';
import {reserveMailBudget} from './mail-budget.mjs';
const invalidCode=()=>new ApiError(400,'Código inválido, expirado ou já utilizado. Confira ou solicite um novo código.');
export function unlockIdentity(env,value){
 const identifier=typeof value==='string'?value.trim().toLowerCase():'';
 if(!identifier||identifier.length>254)throw new ApiError(400,'Informe o e-mail ou usuário da conta.');
 const master=identifier===env.MASTER_LOGIN?.trim().toLowerCase();
 return {identifier,master,key:loginKey(env,master?'master-login':'login',identifier)};
}
const codeDigest=(env,key,generation,code)=>privateDigest(env.AUTH_RATE_SECRET,`unlock:${key}:${generation}:${code}`);
export async function requestUnlock(request,env,value,background={}){
 const identity=unlockIdentity(env,value);
 await limitRequest(request,env,'unlock-mail',identity.identifier,3,3600);
 if(!mailEnabled(env))throw new ApiError(503,'O envio de e-mails está indisponível. Tente novamente mais tarde.');
 // The response is identical for unknown, unlocked and locked accounts. Delivery runs after it.
 const delivery=deliverUnlock(env,identity).catch(()=>{});
 if(background.waitUntil)background.waitUntil(delivery);else await delivery;
 return {message:'Se a conta estiver bloqueada, enviaremos um código ao e-mail cadastrado. Confira a caixa de entrada e o spam. O código vale por 10 minutos; solicitar outro invalida o anterior.'};
}
async function deliverUnlock(env,{identifier,master,key}){
 const recipient=master?env.MASTER_EMAIL:(await env.DB.prepare('SELECT email FROM customer_accounts WHERE email=?').bind(identifier).first())?.email;
 if(!recipient)return;
 const row=await env.DB.prepare('SELECT generation FROM account_login_security WHERE key=? AND hits>=?').bind(key,LOGIN_MAX_ATTEMPTS).first();
 if(!row)return;
 await rateLimit(env,'mail:recipient',recipient,3,3600);
 await reserveMailBudget(env,{master});
 const now=Date.now(),code=String(randomInt(0,100000000)).padStart(8,'0'),hash=codeDigest(env,key,row.generation,code);
 const reserved=await env.DB.prepare('UPDATE account_login_security SET code_hash=?,code_expires=?,code_tries=0,last_sent_at=? WHERE key=? AND generation=? AND hits>=? AND last_sent_at<=?').bind(hash,now+600000,now,key,row.generation,LOGIN_MAX_ATTEMPTS,now-60000).run();
 if(reserved.meta.changes!==1)return;
 let sent=false;
 try{
  const url=new URL('/desbloquear-conta/',env.SITE_ORIGIN);
  if(url.protocol!=='https:')throw new Error('HTTPS required for unlock email');
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`unlock-${hash}`},body:JSON.stringify({from:env.MAIL_FROM,to:[recipient],subject:'Código para desbloquear seu acesso | Simão Ferramentas',text:`Seu código de desbloqueio é: ${code}\n\nDigite o código em ${url.href}\nEle vale por 10 minutos, só pode ser usado uma vez e permite até 5 tentativas de confirmação.\n\nDepois de desbloquear, entre com sua senha. Não compartilhe este código. Se você não solicitou, ignore este e-mail; o acesso continuará bloqueado.`}),signal:AbortSignal.timeout(12000)});
  sent=response.ok;
 }finally{
  // Failed delivery never unlocks the account or leaves a usable undelivered code.
  if(!sent)await env.DB.prepare('UPDATE account_login_security SET code_hash=NULL,code_expires=NULL WHERE key=? AND generation=? AND code_hash=?').bind(key,row.generation,hash).run();
 }
}
export async function confirmUnlock(request,env,value,code){
 const {key,identifier}=unlockIdentity(env,value);
 await limitRequest(request,env,'unlock-code',identifier,15,3600);
 if(typeof code!=='string'||!/^\d{8}$/.test(code))throw invalidCode();
 // Reserve one of five checks atomically; changing IP cannot reset this budget.
 const row=await env.DB.prepare('UPDATE account_login_security SET code_tries=code_tries+1 WHERE key=? AND hits>=? AND code_hash IS NOT NULL AND code_expires>? AND code_tries<5 RETURNING generation,code_hash,code_expires').bind(key,LOGIN_MAX_ATTEMPTS,Date.now()).first();
 if(!row)throw invalidCode();
 const expected=codeDigest(env,key,row.generation,code);
 if(!timingSafeEqual(Buffer.from(expected),Buffer.from(row.code_hash)))throw invalidCode();
 const result=await env.DB.prepare('DELETE FROM account_login_security WHERE key=? AND generation=? AND code_hash=? AND code_expires>?').bind(key,row.generation,row.code_hash,Date.now()).run();
 if(result.meta.changes!==1)throw invalidCode();
 // This confirms mailbox ownership only; the user must still supply their password.
 return {ok:true,message:'Acesso desbloqueado. Entre novamente com sua senha.'};
}
