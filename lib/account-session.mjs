import {token,digest} from './account-crypto.mjs';
import {masterCredentials} from './master-credentials.mjs';

function cookieName(request){const u=new URL(request.url);return u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)?'simao_session_dev':'__Host-simao_session';}
export function cookieToken(request){const name=cookieName(request),parts=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));if(parts.length!==1)return null;const value=parts[0].slice(name.length+1);return /^[a-f0-9]{64}$/.test(value)?value:null;}
export function sessionCookie(request,value,maxAge){return `${cookieName(request)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cookieName(request).startsWith('__Host-')?'; Secure':''}`;}
export async function readSession(request,env){
 const raw=cookieToken(request);if(!raw||!env.DB)return null;
 const session=await env.DB.prepare('SELECT * FROM account_sessions WHERE token_hash=? AND expires_at>?').bind(digest(raw),Date.now()).first();
 if(!session)return null;
 if(session.kind==='master'){
  const credentials=await masterCredentials(env);
  return credentials.version&&session.auth_version===credentials.version?{kind:'master',id:env.MASTER_USER_ID||'master',name:env.MASTER_LOGIN,tokenHash:session.token_hash,mustChangePassword:credentials.mustChangePassword,authenticatedAt:session.created_at,version:session.auth_version}:null;
 }
 if(session.kind!=='customer')return null;
 const user=await env.DB.prepare('SELECT id,email,profile_json,email_verified,auth_version,created_at,must_change_password FROM customer_accounts WHERE id=?').bind(session.principal_id).first();
 if(!user||String(user.auth_version)!==session.auth_version)return null;
 return {kind:'customer',id:user.id,email:user.email,profile:JSON.parse(user.profile_json),emailVerified:!!user.email_verified,version:user.auth_version,mustChangePassword:!!user.must_change_password,createdAt:user.created_at,tokenHash:session.token_hash};
}
export async function createSession(request,env,kind,id,version){
 const raw=token(),now=Date.now(),seconds=kind==='master'?4*3600:7*24*3600;
 const old=cookieToken(request);
 await env.DB.batch([
  env.DB.prepare('DELETE FROM account_sessions WHERE expires_at<=? OR token_hash=?').bind(now,old?digest(old):''),
  env.DB.prepare('INSERT INTO account_sessions (token_hash,principal_id,kind,auth_version,expires_at,created_at) VALUES (?,?,?,?,?,?)').bind(digest(raw),id,kind,String(version),now+seconds*1000,now)
 ]);
 return sessionCookie(request,raw,seconds);
}
export async function destroySession(request,env){const raw=cookieToken(request);if(raw)await env.DB.prepare('DELETE FROM account_sessions WHERE token_hash=?').bind(digest(raw)).run();return sessionCookie(request,'',0);}
