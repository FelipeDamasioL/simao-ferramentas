import {token,digest} from './account-crypto.mjs';
import {rateLimit} from './account-rate-limit.mjs';
import {reserveMailBudget} from './mail-budget.mjs';
export const mailEnabled=env=>!!(env.RESEND_API_KEY&&env.MAIL_FROM&&env.SITE_ORIGIN);
export async function sendAccountMail(env,user,purpose){
 if(!mailEnabled(env))return false;
 await rateLimit(env,'mail:recipient',user.email,3,3600);
 await reserveMailBudget(env);
 const raw=token(),hash=digest(raw),now=Date.now(),isReset=purpose==='reset',field=isReset?'reset':'verify';
 await env.DB.prepare(`UPDATE customer_accounts SET ${field}_hash=?,${field}_expires=? WHERE id=? AND auth_version=?`).bind(hash,now+20*60*1000,user.id,user.auth_version).run();
 const url=new URL(isReset?'/recuperar-senha/':'/confirmar-email/',env.SITE_ORIGIN);
 if(url.protocol!=='https:')throw new Error('HTTPS required for account email');
 url.hash='token='+raw;
 const title=isReset?'Redefina sua senha':'Confirme seu e-mail';
 const text=`Simão Ferramentas\n\n${title}\n\nAcesse este link para ${isReset?'criar uma nova senha':'confirmar o e-mail da sua conta'}:\n${url}\n\nO link é válido por 20 minutos e só pode ser usado uma vez. Se você não fez esta solicitação, ignore esta mensagem. Não compartilhe o link com outras pessoas.\n\nSimão Ferramentas · Araguaína - TO`;
 let response;
 try{response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`${field}-${hash}`},body:JSON.stringify({from:env.MAIL_FROM,to:[user.email],subject:`${title} | Simão Ferramentas`,text}),signal:AbortSignal.timeout(12000)});}catch{return false;}
 return response.ok;
}
