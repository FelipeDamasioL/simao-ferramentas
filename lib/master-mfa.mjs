import {randomInt,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {ApiError} from './admin-security.mjs';
import {token,digest,privateDigest} from './account-crypto.mjs';
import {rateLimit,limitRequest} from './account-rate-limit.mjs';
import {mailEnabled} from './account-mail.mjs';
import {masterCredentials} from './master-credentials.mjs';
import {reserveMailBudget} from './mail-budget.mjs';

const invalid=()=>new ApiError(400,'Código inválido, expirado ou já utilizado. Entre novamente para receber outro.');
function name(request){const u=new URL(request.url);return u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)?'simao_mfa_dev':'__Host-simao_mfa';}
export function mfaCookie(request,value,age=600){return `${name(request)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${name(request).startsWith('__Host-')?'; Secure':''}`;}
function pending(request){const key=name(request)+'=',parts=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(key));if(parts.length!==1)return null;const raw=parts[0].slice(key.length);return /^[a-f0-9]{64}$/.test(raw)?raw:null;}
const codeHash=(env,id,code)=>privateDigest(env.AUTH_RATE_SECRET,`master-login:${id}:${code}`);
export async function cancelMasterMfa(request,env){const raw=pending(request);if(raw)await env.DB.prepare('DELETE FROM master_login_challenges WHERE token_hash=?').bind(digest(raw)).run();}
export async function startMasterMfa(request,env,credentials){
 if(!mailEnabled(env)||!env.MASTER_EMAIL||!env.AUTH_RATE_SECRET)throw new ApiError(503,'A confirmação por e-mail está indisponível. O acesso continua protegido; tente novamente mais tarde.');
 await limitRequest(request,env,'master-email-code','master',6,3600);
 await rateLimit(env,'master-email-cooldown','master',1,60);
 await reserveMailBudget(env,{master:true});
 const raw=token(),id=digest(raw),code=String(randomInt(0,100000000)).padStart(8,'0'),now=Date.now();
 const old=pending(request);
 await env.DB.batch([
  env.DB.prepare('DELETE FROM master_login_challenges WHERE expires_at<=? OR token_hash=?').bind(now,old?digest(old):''),
  env.DB.prepare('INSERT INTO master_login_challenges (token_hash,code_hash,auth_version,expires_at,tries,created_at) VALUES (?,?,?,?,0,?)').bind(id,codeHash(env,id,code),credentials.version,now+600000,now)
 ]);
 let sent=false;
 try{
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`master-login-${id}`},body:JSON.stringify({from:env.MAIL_FROM,to:[env.MASTER_EMAIL],subject:'Código de acesso master | Simão Ferramentas',text:`Seu código para entrar no painel master é: ${code}\n\nEle vale por 10 minutos e pode ser usado uma única vez, no navegador em que você informou sua senha. São permitidas até 5 tentativas.\n\nNão compartilhe o código. Se você não tentou entrar, sua senha pode ter sido descoberta; troque-a usando o acesso seguro do painel.`}),signal:AbortSignal.timeout(12000)});
  sent=response.ok;
 }catch{}finally{if(!sent)await env.DB.prepare('DELETE FROM master_login_challenges WHERE token_hash=?').bind(id).run();}
 if(!sent)throw new ApiError(503,'Não foi possível enviar o código. Nenhum acesso foi liberado. Aguarde um minuto e tente novamente.');
 return mfaCookie(request,raw);
}
export async function confirmMasterMfa(request,env,code){
 await rateLimit(env,'master-code-ip',request.headers.get('cf-connecting-ip')||'unknown',60,3600);
 const raw=pending(request);if(!raw||typeof code!=='string'||!/^\d{8}$/.test(code))throw invalid();
 const id=digest(raw),now=Date.now();
 const row=await env.DB.prepare('UPDATE master_login_challenges SET tries=tries+1 WHERE token_hash=? AND expires_at>? AND tries<5 RETURNING code_hash,auth_version').bind(id,now).first();
 if(!row||!timingSafeEqual(Buffer.from(codeHash(env,id,code)),Buffer.from(row.code_hash)))throw invalid();
 const credentials=await masterCredentials(env);
 if(!credentials.version||row.auth_version!==credentials.version)throw invalid();
 const consumed=await env.DB.prepare('DELETE FROM master_login_challenges WHERE token_hash=? AND code_hash=? AND auth_version=? AND expires_at>?').bind(id,row.code_hash,credentials.version,Date.now()).run();
 if(consumed.meta.changes!==1)throw invalid();
 return credentials;
}
